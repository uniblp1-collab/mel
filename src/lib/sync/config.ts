// ClientID приложения Яндекс OAuth. Регистрируется на https://oauth.yandex.ru/client/new
// с единственным правом `cloud_api:disk.app_folder` и redirect URI вида
// https://<ваш-домен>/mel/auth.html. Подставляется на этапе сборки через
// переменную окружения VITE_YANDEX_CLIENT_ID (см. docs/user-guide.md и README).
export const YANDEX_CLIENT_ID: string = import.meta.env.VITE_YANDEX_CLIENT_ID ?? '';

export const SYNC_SCHEMA_VERSION = 2;

// Путь к файлу журнала внутри папки приложения на Диске.
export const REMOTE_FILE_PATH = 'app:/mel-data.json';

export const YANDEX_OAUTH_URL = 'https://oauth.yandex.ru/authorize';
export const YANDEX_DISK_API = 'https://cloud-api.yandex.net/v1/disk';

/** Абсолютный redirect_uri для OAuth — страница-приёмник токена. */
export function authRedirectUri(): string {
  return new URL('auth.html', document.baseURI).href;
}

export function isSyncConfigured(): boolean {
  return YANDEX_CLIENT_ID.trim().length > 0;
}
