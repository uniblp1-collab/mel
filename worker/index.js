const ORIGIN = 'https://uniblp1-collab.github.io';
const enc = new TextEncoder();
const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      'Access-Control-Allow-Origin': ORIGIN,
      'Access-Control-Allow-Headers': 'Authorization, Content-Type',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      Vary: 'Origin',
      'X-Content-Type-Options': 'nosniff',
      ...(status === 429 ? { 'Retry-After': '60' } : {}),
    },
  });
const hash = async (s) =>
  Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s))), (b) =>
    b.toString(16).padStart(2, '0'),
  ).join('');
const blocked = () => json({ error: 'rate limited' }, 429);
const allowed = async (limiter, key) => (await limiter.limit({ key })).success;
function validSnapshot(data) {
  const tables = [
    'workouts',
    'wods',
    'movements',
    'oneRepMaxes',
    'bodyWeights',
    'memberships',
    'attendances',
    'reminders',
  ];
  if (data?.schema !== 2 || data.settings?.id !== 'main' || data.levelConfig?.id !== 'main') return false;
  if (!Array.isArray(data.levelConfig.ladder) || !Number.isFinite(data.levelConfig.baselineCount))
    return false;
  if (data.settings.timerHistory !== undefined && !Array.isArray(data.settings.timerHistory)) return false;
  return tables.every(
    (k) => Array.isArray(data[k]) && data[k].every((row) => typeof row?.id === 'string' && row.id.length > 0),
  );
}

export default {
  async fetch(req, env) {
    try {
      const url = new URL(req.url);
      if (req.headers.get('Origin') && req.headers.get('Origin') !== ORIGIN)
        return json({ error: 'origin forbidden' }, 403);
      if (req.method === 'OPTIONS') return json({});
      if (!['/health', '/backups', '/backup'].includes(url.pathname))
        return json({ error: 'not found' }, 404);
      if (req.method !== 'GET' && !(url.pathname === '/backup' && req.method === 'POST'))
        return json({ error: 'method not allowed' }, 405);
      const ip = await hash(req.headers.get('CF-Connecting-IP') || 'unknown');
      if (!(await allowed(env.IP, ip))) return blocked();
      if (url.pathname === '/health') {
        await env.DB.prepare('SELECT 1').first();
        return json({ ok: true, service: '45rep-backup' });
      }
      const match = /^Bearer ([a-f0-9]{64})$/i.exec(req.headers.get('Authorization') || '');
      if (!match) return json({ error: 'backup key required' }, 401);
      const vault = await hash(match[1].toLowerCase());
      if (!(await allowed(req.method === 'POST' ? env.WRITE : env.READ, vault))) return blocked();
      if (url.pathname === '/backups' && req.method === 'GET') {
        const rows = await env.DB.prepare(
          'SELECT version,created_at FROM backups WHERE vault=? ORDER BY version DESC LIMIT 30',
        )
          .bind(vault)
          .all();
        return json({ backups: rows.results });
      }
      if (url.pathname === '/backup' && req.method === 'GET') {
        const version = url.searchParams.get('version');
        if (version !== null && (!/^[1-9]\d*$/.test(version) || !Number.isSafeInteger(Number(version))))
          return json({ error: 'bad version' }, 400);
        const row = version
          ? await env.DB.prepare('SELECT * FROM backups WHERE vault=? AND version=?')
              .bind(vault, Number(version))
              .first()
          : await env.DB.prepare('SELECT * FROM backups WHERE vault=? ORDER BY version DESC LIMIT 1')
              .bind(vault)
              .first();
        return row
          ? json({ version: row.version, created_at: row.created_at, payload: JSON.parse(row.payload) })
          : json({ error: 'not found' }, 404);
      }
      if (url.pathname === '/backup' && req.method === 'POST') {
        if (req.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase() !== 'application/json')
          return json({ error: 'JSON required' }, 415);
        if (Number(req.headers.get('Content-Length')) > 750000)
          return json({ error: 'backup exceeds 750 KB' }, 413);
        const reader = req.body?.getReader();
        if (!reader) return json({ error: 'missing body' }, 400);
        let size = 0;
        const chunks = [];
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          size += value.length;
          if (size > 750000) {
            await reader.cancel();
            return json({ error: 'backup exceeds 750 KB' }, 413);
          }
          chunks.push(value);
        }
        const buf = new Uint8Array(size);
        let offset = 0;
        for (const c of chunks) {
          buf.set(c, offset);
          offset += c.length;
        }
        let data;
        try {
          data = JSON.parse(new TextDecoder().decode(buf));
        } catch {
          return json({ error: 'invalid JSON' }, 400);
        }
        if (!validSnapshot(data)) return json({ error: 'invalid schema' }, 400);
        const payload = JSON.stringify(data);
        if (enc.encode(payload).length > 750000) return json({ error: 'backup exceeds 750 KB' }, 413);
        // Legacy writers can create a vault or retry identical content only.
        const rawBase = url.searchParams.get('base') ?? '0';
        const base = Number(rawBase);
        if (!/^(0|[1-9]\d*)$/.test(rawBase) || !Number.isSafeInteger(base))
          return json({ error: 'invalid base' }, 400);
        const exists = await env.DB.prepare('SELECT 1 FROM backups WHERE vault=? LIMIT 1')
          .bind(vault)
          .first();
        if (!exists && !(await allowed(env.CREATE, ip))) return blocked();

        // D1 executes the batch in one transaction. Return the version from the same transaction.
        const [insert, , latest] = await env.DB.batch([
          env.DB.prepare(
            `INSERT INTO backups(vault,version,created_at,payload)
             SELECT ?, COALESCE(last.version,0)+1, ?, incoming.body
             FROM (SELECT ? AS body) AS incoming
             LEFT JOIN (SELECT version,payload FROM backups WHERE vault=? ORDER BY version DESC LIMIT 1) AS last
             ON true WHERE COALESCE(last.version,0)=? AND (last.version IS NULL OR last.payload<>incoming.body)`,
          ).bind(vault, new Date().toISOString(), payload, vault, base),
          env.DB.prepare(
            'DELETE FROM backups WHERE vault=? AND version NOT IN (SELECT version FROM backups WHERE vault=? ORDER BY version DESC LIMIT 30)',
          ).bind(vault, vault),
          env.DB.prepare(
            'SELECT version,created_at,payload=? AS same FROM backups WHERE vault=? ORDER BY version DESC LIMIT 1',
          ).bind(payload, vault),
        ]);
        const head = latest.results[0];
        if (!head?.same) return json({ error: 'version conflict', version: head?.version ?? 0 }, 409);
        return json({ version: head.version, created_at: head.created_at }, insert.meta.changes ? 201 : 200);
      }
      return json({ error: 'not found' }, 404);
    } catch {
      return json({ error: 'backup service unavailable' }, 500);
    }
  },
};
