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
    },
  });
const hash = async (s) =>
  Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s))), (b) =>
    b.toString(16).padStart(2, '0'),
  ).join('');
export default {
  async fetch(req, env) {
    try {
      const url = new URL(req.url);
      if (req.headers.get('Origin') && req.headers.get('Origin') !== ORIGIN)
        return json({ error: 'origin forbidden' }, 403);
      if (req.method === 'OPTIONS') return json({});
      if (url.pathname === '/health' && req.method === 'GET') {
        await env.DB.prepare('SELECT 1').first();
        return json({ ok: true, service: '45rep-backup' });
      }
      const key = (req.headers.get('Authorization') || '').replace(/^Bearer /, '');
      if (!/^[a-f0-9]{64}$/.test(key)) return json({ error: 'backup key required' }, 401);
      const vault = await hash(key);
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
        if (version && !/^\d+$/.test(version)) return json({ error: 'bad version' }, 400);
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
        if (
          !data ||
          data.schema !== 2 ||
          !['workouts', 'wods', 'oneRepMaxes', 'bodyWeights'].every((k) => Array.isArray(data[k]))
        )
          return json({ error: 'invalid schema' }, 400);
        const payload = JSON.stringify(data);
        const last = await env.DB.prepare(
          'SELECT version,created_at,payload FROM backups WHERE vault=? ORDER BY version DESC LIMIT 1',
        )
          .bind(vault)
          .first();
        if (last?.payload === payload) return json({ version: last.version, created_at: last.created_at });
        // The deployed handler reads If-Match but does not apply it.
        const now = new Date().toISOString();
        await env.DB.batch([
          env.DB.prepare(
            'INSERT INTO backups(vault,version,created_at,payload) SELECT ?,COALESCE(MAX(version),0)+1,?,? FROM backups WHERE vault=?',
          ).bind(vault, now, payload, vault),
          env.DB.prepare(
            'DELETE FROM backups WHERE vault=? AND version NOT IN (SELECT version FROM backups WHERE vault=? ORDER BY version DESC LIMIT 30)',
          ).bind(vault, vault),
        ]);
        const row = await env.DB.prepare(
          'SELECT version,created_at FROM backups WHERE vault=? ORDER BY version DESC LIMIT 1',
        )
          .bind(vault)
          .first();
        return json(row, 201);
      }
      return json({ error: 'not found' }, 404);
    } catch {
      return json({ error: 'backup service unavailable' }, 500);
    }
  },
};
