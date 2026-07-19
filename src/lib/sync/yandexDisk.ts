import { YANDEX_DISK_API, REMOTE_FILE_PATH } from './config';

export class SyncHttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = 'SyncHttpError';
    this.status = status;
  }
}

function authHeaders(token: string): HeadersInit {
  return { Authorization: `OAuth ${token}` };
}

/** Метаданные файла, включая revision для контроля параллельных изменений (SR-10). */
export async function stat(token: string): Promise<{ revision: number } | null> {
  const url = `${YANDEX_DISK_API}/resources?path=${encodeURIComponent(REMOTE_FILE_PATH)}&fields=revision`;
  const res = await fetch(url, { headers: authHeaders(token) });
  if (res.status === 404) return null; // файл ещё не создан
  if (res.status === 401) throw new SyncHttpError(401, 'unauthorized');
  if (!res.ok) throw new SyncHttpError(res.status, `stat failed: ${res.status}`);
  const data = (await res.json()) as { revision?: number };
  return { revision: data.revision ?? 0 };
}

/** Скачивание файла журнала. 404 → файл ещё не создан (SR-8). */
export async function pull(token: string): Promise<unknown | null> {
  const url = `${YANDEX_DISK_API}/resources/download?path=${encodeURIComponent(REMOTE_FILE_PATH)}`;
  const res = await fetch(url, { headers: authHeaders(token) });
  if (res.status === 404) return null;
  if (res.status === 401) throw new SyncHttpError(401, 'unauthorized');
  if (!res.ok) throw new SyncHttpError(res.status, `download href failed: ${res.status}`);
  const { href } = (await res.json()) as { href: string };
  const fileRes = await fetch(href);
  if (fileRes.status === 404) return null;
  if (!fileRes.ok) throw new SyncHttpError(fileRes.status, `download failed: ${fileRes.status}`);
  return fileRes.json();
}

/** Заливка файла журнала с overwrite=true (SR-9). */
export async function push(token: string, payload: unknown): Promise<void> {
  const url = `${YANDEX_DISK_API}/resources/upload?path=${encodeURIComponent(REMOTE_FILE_PATH)}&overwrite=true`;
  const res = await fetch(url, { headers: authHeaders(token) });
  if (res.status === 401) throw new SyncHttpError(401, 'unauthorized');
  if (!res.ok) throw new SyncHttpError(res.status, `upload href failed: ${res.status}`);
  const { href } = (await res.json()) as { href: string };
  const putRes = await fetch(href, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!putRes.ok && putRes.status !== 201 && putRes.status !== 202) {
    throw new SyncHttpError(putRes.status, `upload failed: ${putRes.status}`);
  }
}
