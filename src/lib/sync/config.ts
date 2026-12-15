export const GOOGLE_CLIENT_ID: string = import.meta.env.VITE_GOOGLE_CLIENT_ID ?? '';
export const SYNC_SCHEMA_VERSION = 2;
export const REMOTE_FILE_NAME = '45rep-backup.json';
export const GOOGLE_SCOPE = 'https://www.googleapis.com/auth/drive.file';
export function isSyncConfigured(): boolean { return GOOGLE_CLIENT_ID.trim().length > 0; }
