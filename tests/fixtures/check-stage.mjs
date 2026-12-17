import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const name = process.env.REP_QA_WORKER;
assert.match(name || '', /^45rep-qa-[a-f0-9]{10}$/);
const base = 'https://' + name + '.uniblp1.workers.dev';
const key = () => randomBytes(32).toString('hex');
const a = key();
const gate = readFileSync(process.env.REP_QA_ACCESS, 'utf8');
const sample = {
  schema: 2,
  workouts: [],
  wods: [],
  oneRepMaxes: [],
  bodyWeights: [],
  movements: [],
  attendances: [],
  memberships: [],
  reminders: [],
  settings: { id: 'main', theme: 'light', units: 'kg' },
  levelConfig: { id: 'main', baselineCount: 0, ladder: [] },
};
async function call(token, marker, path = '/backup') {
  const post = marker !== undefined;
  const r = await fetch(base + path, {
    redirect: 'error',
    headers: { 'X-QA': gate, 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
    method: post ? 'POST' : 'GET',
    body: post ? JSON.stringify({ ...sample, marker }) : undefined,
  });
  if (!r.headers.get('content-type')?.includes('application/json')) {
    const html = await r.text();
    throw Error(
      'HTTP ' +
        r.status +
        ' ' +
        html.match(/<title>([^<]{0,100})/i)?.[1] +
        ' ' +
        html.match(/Error [0-9]{4}/)?.[0],
    );
  }
  return { status: r.status, retry: r.headers.get('retry-after'), data: await r.json() };
}
assert.equal((await fetch(base + '/health')).status, 403);
assert.equal((await call(a, 'initial')).status, 201);
const pair = await Promise.all(['one', 'two'].map((marker) => call(a, marker, '/backup?base=1')));
assert.deepEqual(pair.map((p) => p.status).sort(), [201, 409]);
assert.equal(
  (await call(a, undefined, '/backup?version=2')).data.payload.marker,
  ['one', 'two'][pair.findIndex((p) => p.status === 201)],
);
const duplicate = await Promise.all([call(a, 'same', '/backup?base=2'), call(a, 'same', '/backup?base=2')]);
assert.deepEqual(duplicate.map((p) => p.status).sort(), [200, 201]);
assert.equal((await call(a, undefined, '/backups')).data.backups.length, 3);
console.log('PASS isolated endpoint, parallel versions and duplicate suppression');
const statuses = [];
for (let n = 0; n < 4; n++) {
  const r = await call(key(), 'qa');
  statuses.push(r.status);
  if (r.status === 429) {
    assert.equal(r.retry, '60');
    break;
  }
}
console.log('New vault statuses', statuses);
assert.ok(statuses.includes(429));
