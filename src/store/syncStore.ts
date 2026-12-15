import { emptyJournal, validateBackup } from '../lib/validateBackup';
import type { ExportPayload } from '../lib/exportImport';
import { create } from 'zustand';
import { db } from '../db/db';
import { buildExportPayload, importJSON, downloadFile } from '../lib/exportImport';
import {
  generateKey,
  validKey,
  listBackups,
  readBackup,
  writeBackup,
  type BackupVersion,
} from '../lib/sync/cloudBackup';
import { useSettingsStore } from './settingsStore';
export type SyncStatus = 'disconnected' | 'synced' | 'dirty' | 'syncing' | 'error';
interface SyncState {
  status: SyncStatus;
  lastSyncedAt: string | null;
  errorText: string | null;
  key: string | null;
  versions: BackupVersion[];
  init: () => Promise<void>;
  beginConnect: () => Promise<void>;
  connectExisting: (key: string) => Promise<void>;
  disconnect: () => Promise<void>;
  syncNow: (opts?: { silent?: boolean }) => Promise<void>;
  markDirty: () => void;
  refresh: () => Promise<void>;
  restore: (version: number) => Promise<void>;
}
const ID = 'cloudflare-backup-key';
let timer: ReturnType<typeof setTimeout> | null = null;
let generation = 0;
let busy = false;
let fingerprint = '';
async function digest(payload: ExportPayload) {
  const input = JSON.stringify({ ...payload, updatedAt: '', exportedAt: '' });
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0')).join('');
}
async function pending(key: string) {
  const token = await db.auth.get(ID);
  return (
    token?.accessToken !== key ||
    token.restorePending ||
    localStorage.getItem('45rep-restore-pending') === key
  );
}
function clearPending() {
  localStorage.removeItem('45rep-restore-pending');
}
async function persist(key: string, restorePending = false) {
  await db.auth.put({ id: ID, restorePending, accessToken: key, expiresAt: '9999-12-31T23:59:59Z' });
}
function message(e: unknown) {
  return e instanceof Error ? e.message : 'Облачная копия недоступна';
}
export const useSyncStore = create<SyncState>((set, get) => ({
  status: 'disconnected',
  lastSyncedAt: null,
  errorText: null,
  key: null,
  versions: [],
  init: async () => {
    const token = await db.auth.get(ID);
    if (!token || !validKey(token.accessToken)) return;
    fingerprint = token.backupDigest ?? '';
    set({ key: token.accessToken, status: 'dirty' });
    await get().refresh();
  },
  beginConnect: async () => {
    if (get().key || busy) return;
    const key = generateKey();
    await persist(key);
    clearPending();
    fingerprint = '';
    set({ key, status: 'dirty', versions: [], lastSyncedAt: null, errorText: null });
    await get().syncNow();
  },
  connectExisting: async (key) => {
    key = key.trim().toLowerCase();
    if (!validKey(key)) throw new Error('Ключ должен состоять из 64 шестнадцатеричных символов');
    if (busy) throw new Error('Дождитесь окончания операции');
    const data = await listBackups(key);
    if (!data.backups.length) throw new Error('Копии по этому ключу не найдены');
    await persist(key, true);
    clearPending();
    fingerprint = '';
    set({
      key,
      versions: data.backups,
      lastSyncedAt: data.backups[0].created_at,
      status: 'dirty',
      errorText: null,
    });
  },
  disconnect: async () => {
    if (busy) return;
    if (timer) clearTimeout(timer);
    timer = null;
    await db.auth.delete(ID);
    clearPending();
    fingerprint = '';
    set({ key: null, status: 'disconnected', versions: [], lastSyncedAt: null, errorText: null });
  },
  refresh: async () => {
    const key = get().key;
    if (!key) return;
    try {
      const data = await listBackups(key);
      if (get().key !== key) return;
      set({ versions: data.backups, lastSyncedAt: data.backups[0]?.created_at ?? null, errorText: null });
    } catch (e) {
      set({ status: 'error', errorText: message(e) });
    }
  },
  markDirty: () => {
    if (!get().key) return;
    generation++;
    if (!busy) set({ status: 'dirty' });
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => void get().syncNow({ silent: true }), 30000);
  },
  syncNow: async (opts) => {
    const key = get().key;
    if (!key || busy) return;
    if (!navigator.onLine) {
      set({ status: 'dirty', errorText: opts?.silent ? null : 'Нет сети. Записи сохранены на устройстве.' });
      return;
    }
    busy = true;
    if (timer) clearTimeout(timer);
    timer = null;
    const start = generation;
    set({ status: 'syncing', errorText: null });
    try {
      if (await pending(key)) {
        set({ status: 'dirty', errorText: 'Сначала восстановите выбранную облачную копию.' });
        return;
      }
      const payload = await buildExportPayload();
      if (opts?.silent && emptyJournal(payload)) {
        set({
          status: 'dirty',
          errorText: 'Автокопия пустого журнала пропущена. Сохранить его можно вручную.',
        });
        return;
      }
      validateBackup(payload);
      const signature = await digest(payload);
      if (signature === fingerprint) {
        set({ status: generation === start ? 'synced' : 'dirty' });
        return;
      }
      const result = await writeBackup(key, payload);
      fingerprint = signature;
      await db.auth
        .where('id')
        .equals(ID)
        .and((t) => t.accessToken === key)
        .modify({ backupDigest: signature });
      set({
        status: generation === start ? 'synced' : 'dirty',
        lastSyncedAt: result.created_at,
        errorText: null,
      });
      await get().refresh();
    } catch (e) {
      set({ status: 'error', errorText: message(e) });
    } finally {
      busy = false;
      if (generation !== start) {
        if (timer) clearTimeout(timer);
        timer = setTimeout(() => void get().syncNow({ silent: true }), 30000);
      }
    }
  },
  restore: async (version) => {
    const key = get().key;
    if (!key || busy) return;
    busy = true;
    if (timer) clearTimeout(timer);
    timer = null;
    set({ status: 'syncing', errorText: null });
    try {
      const start = generation;
      const record = await readBackup(key, version);
      const p = record.payload as ExportPayload;
      if (record.version !== version) throw new Error('Некорректная копия');
      validateBackup(p);
      const local = await buildExportPayload();
      if (start !== generation || (await db.auth.get(ID))?.accessToken !== key) {
        throw new Error('Во время загрузки данные изменились. Повторите восстановление.');
      }
      downloadFile('45rep-before-restore.json', JSON.stringify(local), 'application/json');
      await importJSON(new File([JSON.stringify(p)], 'backup.json', { type: 'application/json' }));
      await useSettingsStore.getState().load();
      await persist(key);
      clearPending();
      fingerprint = '';
      set({ status: 'dirty' });
    } catch (e) {
      set({ status: 'error', errorText: message(e) });
      throw e;
    } finally {
      busy = false;
    }
  },
}));
export function notifyDataChanged() {
  useSyncStore.getState().markDirty();
}
