import { emptyJournal, validateBackup } from '../lib/validateBackup';
import type { ExportPayload } from '../lib/exportImport';
import { create } from 'zustand';
import { db } from '../db/db';
import { buildExportPayload, importJSON, downloadFile, digest } from '../lib/exportImport';
import {
  generateKey,
  validKey,
  listBackups,
  readBackup,
  writeBackup,
  VersionConflict,
  type BackupVersion,
} from '../lib/sync/cloudBackup';
import { useSettingsStore } from './settingsStore';
export type SyncStatus = 'disconnected' | 'synced' | 'dirty' | 'syncing' | 'error';
interface SyncState {
  conflict: boolean;
  pendingRestore: boolean;
  status: SyncStatus;
  lastSyncedAt: string | null;
  errorText: string | null;
  key: string | null;
  versions: BackupVersion[];
  init: () => Promise<void>;
  beginConnect: () => Promise<void>;
  connectExisting: (key: string) => Promise<void>;
  disconnect: () => Promise<void>;
  syncNow: (opts?: { silent?: boolean; reviewed?: { version: number; signature: string } }) => Promise<void>;
  markDirty: () => void;
  refresh: () => Promise<void>;
  restore: (version: number, reviewed?: string) => Promise<void>;
}
const ID = 'cloudflare-backup-key';
let timer: ReturnType<typeof setTimeout> | null = null;
let generation = 0;
let busy = false;
let fingerprint = '';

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
async function persist(key: string, restorePending = false, backupVersion = 0, backupDigest = '') {
  await db.auth.put({
    id: ID,
    restorePending,
    backupVersion,
    backupDigest,
    accessToken: key,
    expiresAt: '9999-12-31T23:59:59Z',
  });
}
function message(e: unknown) {
  return e instanceof Error ? e.message : 'Облачная копия недоступна';
}
export const useSyncStore = create<SyncState>((set, get) => ({
  conflict: false,
  pendingRestore: false,
  status: 'disconnected',
  lastSyncedAt: null,
  errorText: null,
  key: null,
  versions: [],
  init: async () => {
    const token = await db.auth.get(ID);
    if (!token || !validKey(token.accessToken)) return;
    fingerprint = token.backupDigest ?? '';
    set({ key: token.accessToken, pendingRestore: !!token.restorePending, status: 'dirty' });
    await get().refresh();
  },
  beginConnect: async () => {
    if (get().key || busy || (await db.auth.get(ID))) return;
    const key = generateKey();
    await persist(key);
    clearPending();
    fingerprint = '';
    set({
      key,
      conflict: false,
      pendingRestore: false,
      status: 'dirty',
      versions: [],
      lastSyncedAt: null,
      errorText: null,
    });
    await get().syncNow();
  },
  connectExisting: async (key) => {
    if (get().key || (await db.auth.get(ID))) throw new Error('Хранилище уже подключено');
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
      pendingRestore: true,
      conflict: false,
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
    set({
      key: null,
      conflict: false,
      pendingRestore: false,
      status: 'disconnected',
      versions: [],
      lastSyncedAt: null,
      errorText: null,
    });
  },
  refresh: async () => {
    const key = get().key;
    if (!key) return;
    try {
      const data = await listBackups(key);
      if (get().key !== key) return;
      const token = await db.auth.get(ID);
      if (!token || token.accessToken !== key) return;
      const head = data.backups[0]?.version ?? 0;
      let base = token.backupVersion;
      if (base === undefined && !token.restorePending) {
        if (!head) base = 0;
        else if (token.backupDigest) {
          const record = await readBackup(key, head);
          if (
            record.version === head &&
            (await digest(record.payload as ExportPayload)) === token.backupDigest
          )
            base = head;
        }
        if (base !== undefined)
          await db.auth
            .where('id')
            .equals(ID)
            .and((t) => t.accessToken === key && t.backupVersion === undefined)
            .modify({ backupVersion: base });
      }
      if (get().key !== key) return;
      const conflict = !token.restorePending && head !== base;
      set({
        versions: data.backups,
        conflict,
        lastSyncedAt: data.backups[0]?.created_at ?? null,
        errorText: conflict ? new VersionConflict().message : null,
        ...(conflict ? { status: 'error' as const } : {}),
      });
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
      const auth = await db.auth.get(ID);
      if (auth?.accessToken !== key) throw new Error('Подключение изменилось');
      const base = opts?.reviewed?.version ?? auth.backupVersion;
      if (base === undefined || (!opts?.reviewed && get().conflict)) throw new VersionConflict();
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
      if (opts?.reviewed && opts.reviewed.signature !== signature)
        throw new Error('Локальные данные изменились. Сравните заново.');
      if (!opts?.reviewed && signature === fingerprint) {
        await get().refresh();
        if (get().conflict || get().status === 'error') return;
        set({ status: generation === start ? 'synced' : 'dirty' });
        return;
      }
      const result = await writeBackup(key, payload, base);
      if (result.version !== base + 1 && result.version !== base) throw new VersionConflict();
      fingerprint = signature;
      await db.auth
        .where('id')
        .equals(ID)
        .and((t) => t.accessToken === key)
        .modify({ backupDigest: signature, backupVersion: result.version, restorePending: false });
      clearPending();
      set({ conflict: false, pendingRestore: false });
      set({
        status: generation === start ? 'synced' : 'dirty',
        lastSyncedAt: result.created_at,
        errorText: null,
      });
      await get().refresh();
    } catch (e) {
      if (e instanceof VersionConflict) {
        set({ conflict: true });
        await get().refresh();
      }
      set({ status: 'error', errorText: message(e) });
    } finally {
      busy = false;
      if (generation !== start) {
        if (timer) clearTimeout(timer);
        timer = setTimeout(() => void get().syncNow({ silent: true }), 30000);
      }
    }
  },
  restore: async (version, reviewed) => {
    const key = get().key;
    if (!key || busy) throw new Error('Дождитесь окончания операции');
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
      if (
        (reviewed && (await digest(local)) !== reviewed) ||
        start !== generation ||
        (await db.auth.get(ID))?.accessToken !== key
      ) {
        throw new Error('Во время загрузки данные изменились. Повторите восстановление.');
      }
      downloadFile('45rep-before-restore.json', JSON.stringify(local), 'application/json');
      await importJSON(new File([JSON.stringify(p)], 'backup.json', { type: 'application/json' }), {
        local,
        key,
        version,
      });
      await useSettingsStore.getState().load();
      clearPending();
      fingerprint = (await db.auth.get(ID))?.backupDigest ?? '';
      set({ status: start === generation ? 'synced' : 'dirty', conflict: false, pendingRestore: false });
      await get().refresh();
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
