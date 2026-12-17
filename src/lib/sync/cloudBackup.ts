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
    redirect: 'error',
    headers: { Authorization: 'Bearer ' + key, ...init.headers },
  });
  if (res.status === 409) throw new VersionConflict();
  if (res.status === 429)
    throw new Error('Слишком много запросов. Повторите через минуту. Данные на устройстве сохранены.');
  if (!res.ok)
    throw new Error(
      res.status === 413
        ? 'Копия превышает 750 КБ. Скачайте JSON вручную.'
        : 'Облачная копия: HTTP ' + res.status,
    );
  const value: unknown = await res.json().catch(() => null);
  const version = (v: unknown) =>
    typeof v === 'object' &&
    v !== null &&
    'version' in v &&
    typeof v.version === 'number' &&
    Number.isSafeInteger(v.version) &&
    v.version > 0 &&
    'created_at' in v &&
    typeof v.created_at === 'string' &&
    Number.isFinite(Date.parse(v.created_at));
  const ok =
    path === '/backups'
      ? typeof value === 'object' &&
        value !== null &&
        'backups' in value &&
        Array.isArray(value.backups) &&
        value.backups.every(version)
      : version(value);
  if (!ok) throw new Error('Сервис не подтвердил операцию. Обновите список копий перед повтором.');
  return value as T;
}
export const listBackups = (key: string) => call<{ backups: BackupVersion[] }>(key, '/backups');
export const readBackup = (key: string, version: number) =>
  call<BackupRecord>(key, '/backup?version=' + version);
export class VersionConflict extends Error {
  constructor() {
    super('В облаке другая версия. Сравните копии и выберите, какую оставить. Автозапись приостановлена.');
  }
}
export const writeBackup = (key: string, payload: unknown, base: number) =>
  call<BackupVersion>(key, '/backup?base=' + base, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
