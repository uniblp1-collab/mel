import { db } from '../../db/db';
import type { AuthToken } from '../../types';

const TOKEN_ID = 'token';

export async function getToken(): Promise<AuthToken | undefined> {
  return db.auth.get(TOKEN_ID);
}

export async function saveToken(accessToken: string, expiresInSec: number): Promise<void> {
  const expiresAt = new Date(Date.now() + expiresInSec * 1000).toISOString();
  await db.auth.put({ id: TOKEN_ID, accessToken, expiresAt });
}

export async function clearToken(): Promise<void> {
  await db.auth.delete(TOKEN_ID);
}

/** true, если до истечения токена меньше 30 дней (SR-22). */
export function isExpiringSoon(token: AuthToken): boolean {
  const THIRTY_DAYS = 1000 * 60 * 60 * 24 * 30;
  return Date.parse(token.expiresAt) - Date.now() < THIRTY_DAYS;
}
