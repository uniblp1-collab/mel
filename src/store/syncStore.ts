import { create } from 'zustand';
import { db } from '../db/db';
import { getToken, clearToken, isExpiringSoon } from '../lib/sync/token';
import { stat, pull, push, SyncHttpError } from '../lib/sync/yandexDisk';
import { mergeRemoteIntoLocal, SyncFormatError } from '../lib/sync/syncFile';
import { YANDEX_CLIENT_ID, YANDEX_OAUTH_URL, authRedirectUri, isSyncConfigured } from '../lib/sync/config';

export type SyncStatus = 'disconnected' | 'synced' | 'dirty' | 'syncing' | 'error';

interface SyncState {
  status: SyncStatus;
  lastSyncedAt: string | null;
  errorText: string | null;
  expiringSoon: boolean;
  init: () => Promise<void>;
  beginConnect: () => void;
  disconnect: () => Promise<void>;
  syncNow: (opts?: { silent?: boolean }) => Promise<void>;
  markDirty: () => void;
}

let debounceTimer: ReturnType<typeof setTimeout> | null = null;
let syncing = false;

async function getDeviceId(): Promise<string> {
  const meta = await db.syncMeta.get('main');
  return meta?.deviceId ?? 'unknown';
}

export const useSyncStore = create<SyncState>((set, get) => ({
  status: 'disconnected',
  lastSyncedAt: null,
  errorText: null,
  expiringSoon: false,

  init: async () => {
    const token = await getToken();
    const meta = await db.syncMeta.get('main');
    if (!token) {
      set({ status: 'disconnected', lastSyncedAt: meta?.lastSyncedAt ?? null });
      return;
    }
    set({
      status: 'synced',
      lastSyncedAt: meta?.lastSyncedAt ?? null,
      expiringSoon: isExpiringSoon(token),
    });
    // Стартовая синхронизация — в фоне, не блокируя UI (SR-18).
    void get().syncNow({ silent: true });
  },

  beginConnect: () => {
    if (!isSyncConfigured()) {
      set({
        status: 'error',
        errorText:
          'Синхронизация не настроена в этой сборке: не задан ClientID Яндекс OAuth. См. docs/user-guide.md.',
      });
      return;
    }
    const state = crypto.randomUUID();
    sessionStorage.setItem('yandex_oauth_state', state);
    const params = new URLSearchParams({
      response_type: 'token',
      client_id: YANDEX_CLIENT_ID,
      redirect_uri: authRedirectUri(),
      scope: 'cloud_api:disk.app_folder',
      state,
      force_confirm: 'yes',
    });
    window.location.href = `${YANDEX_OAUTH_URL}?${params.toString()}`;
  },

  disconnect: async () => {
    await clearToken(); // локальные данные и файл на Диске не трогаем (SR-6)
    set({ status: 'disconnected', errorText: null, expiringSoon: false });
  },

  markDirty: () => {
    const { status } = get();
    if (status === 'disconnected') return;
    if (status !== 'syncing') set({ status: 'dirty' });
    // Отложенная синхронизация через 30 с после изменения (SR-18 debounce).
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => void get().syncNow({ silent: true }), 30_000);
  },

  syncNow: async (opts) => {
    const silent = opts?.silent ?? false;
    const token = await getToken();
    if (!token) return; // тихо пропускаем без токена (SR-20)
    if (!navigator.onLine) {
      if (!silent) set({ errorText: 'Нет сети. Данные сохранены на устройстве и отправятся позже' });
      return;
    }
    if (syncing) return;
    syncing = true;
    if (debounceTimer) {
      clearTimeout(debounceTimer);
      debounceTimer = null;
    }
    set({ status: 'syncing', errorText: null });

    const deviceId = await getDeviceId();
    try {
      // Цикл stat → pull → merge → stat, до 3 попыток (SR-11).
      for (let attempt = 0; attempt < 3; attempt++) {
        const rev1 = await stat(token.accessToken);
        const remote = await pull(token.accessToken);
        const merged = await mergeRemoteIntoLocal(remote, deviceId);
        const rev2 = await stat(token.accessToken);
        if ((rev1?.revision ?? null) === (rev2?.revision ?? null)) {
          await push(token.accessToken, merged);
          const nowIso = new Date().toISOString();
          const meta = await db.syncMeta.get('main');
          if (meta) await db.syncMeta.put({ ...meta, lastSyncedAt: nowIso });
          set({ status: 'synced', lastSyncedAt: nowIso, errorText: null });
          syncing = false;
          return;
        }
      }
      set({ status: 'error', errorText: 'Диск временно недоступен. Попробуем позже' });
    } catch (e) {
      if (e instanceof SyncHttpError && e.status === 401) {
        // Токен отозван/истёк — отключаемся, локальные данные не трогаем (SR-23).
        await clearToken();
        set({ status: 'error', errorText: 'Доступ к Диску истёк. Подключите заново' });
      } else if (e instanceof SyncFormatError) {
        set({ status: 'error', errorText: 'Не удалось прочитать данные с Диска. Локальные записи в порядке' });
      } else if (!navigator.onLine) {
        set({ status: 'error', errorText: 'Нет сети. Данные сохранены на устройстве и отправятся позже' });
      } else {
        set({ status: 'error', errorText: 'Диск временно недоступен. Попробуем позже' });
      }
    } finally {
      syncing = false;
    }
  },
}));

/** Дёргается после любой правки данных — ставит debounce-синхронизацию (SR-18). */
export function notifyDataChanged(): void {
  useSyncStore.getState().markDirty();
}
