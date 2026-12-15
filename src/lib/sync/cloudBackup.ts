import { BACKUP_API } from './config';
export interface BackupVersion {
  version: number;
  created_at: string;
}
export interface BackupRecord extends BackupVersion {
  payload: unknown;
}
export const validKey = (key: string) => /^[a-f0-9]{64}$/.test(key);
export function generateKey() {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) => b.toString(16).padStart(2, '0')).join(
    '',
  );
}
async function call<T>(key: string, path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(BACKUP_API + path, {
    ...init,
    signal: AbortSignal.timeout(20000),
    cache: 'no-store',
    headers: { Authorization: 'Bearer ' + key, ...init.headers },
  });
  if (!res.ok)
    throw new Error(
      res.status === 413
        ? 'Копия превышает 750 КБ. Скачайте JSON вручную.'
        : 'Облачная копия: HTTP ' + res.status,
    );
  return res.json() as Promise<T>;
}
export const listBackups = (key: string) => call<{ backups: BackupVersion[] }>(key, '/backups');
export const readBackup = (key: string, version: number) =>
  call<BackupRecord>(key, '/backup?version=' + version);
export const writeBackup = (key: string, payload: unknown) =>
  call<BackupVersion>(key, '/backup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
