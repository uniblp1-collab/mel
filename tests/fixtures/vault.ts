import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import type { Page } from '@playwright/test';
import worker from '../../worker/index.js';

// Local adapter for the SQL used by the deployed handler. No Cloudflare connection.
export function vault(deny = '') {
  const limiter = (name: string) => ({ limit: async () => ({ success: deny !== name }) });
  const limits = {
    IP: limiter('IP'),
    READ: limiter('READ'),
    WRITE: limiter('WRITE'),
    CREATE: limiter('CREATE'),
  };
  const sql = new DatabaseSync(':memory:');
  sql.exec(
    'CREATE TABLE backups(vault TEXT, version INTEGER, created_at TEXT, payload TEXT, PRIMARY KEY(vault, version))',
  );
  const DB = {
    prepare(query: string) {
      const stmt = sql.prepare(query);
      return {
        bind(...args: (number | string)[]) {
          return {
            first: () => stmt.get(...args),
            all: () => ({ results: stmt.all(...args) }),
            run: () =>
              query.startsWith('SELECT') ? { results: stmt.all(...args) } : { meta: stmt.run(...args) },
          };
        },
      };
    },
    batch(ops: { run: () => unknown }[]) {
      sql.exec('BEGIN');
      try {
        const results = ops.map((op) => op.run());
        sql.exec('COMMIT');
        return results;
      } catch (e) {
        sql.exec('ROLLBACK');
        throw e;
      }
    },
  };
  const state = {
    request(path: string, key: string, body?: string, bare = false) {
      return worker.fetch(
        new Request('https://local.invalid/' + path, {
          method: body === undefined ? 'GET' : 'POST',
          headers: { Authorization: bare ? key : 'Bearer ' + key, 'Content-Type': 'application/json' },
          body,
        }),
        { DB, ...limits },
      );
    },
    fail: false,
    corrupt: false,
    posts: 0,
    async attach(page: Page) {
      await page.route('https://45rep-backup.uniblp1.workers.dev/**', async (route) => {
        const req = route.request();
        const url = new URL(req.url());
        if (url.hostname !== '45rep-backup.uniblp1.workers.dev') return route.abort();
        if (req.method() === 'POST') state.posts++;
        if (state.fail) return route.abort();
        // Remote runs require a disposable, access-controlled QA Worker.
        const stage = process.env.REP_QA_WORKER;
        if (stage && !/^45rep-qa-[a-f0-9]{10}$/.test(stage)) throw new Error('Invalid QA endpoint');
        const response = stage
          ? await fetch('https://' + stage + '.uniblp1.workers.dev' + url.pathname + url.search, {
              redirect: 'error',
              method: req.method(),
              body: req.postData() ?? undefined,
              headers: {
                'X-QA': readFileSync(process.env.REP_QA_ACCESS!, 'utf8'),
                origin: 'https://uniblp1-collab.github.io',
                authorization: req.headers().authorization,
                'Content-Type': 'application/json',
              },
            })
          : await worker.fetch(
              new Request(url, {
                headers: { ...req.headers(), origin: 'https://uniblp1-collab.github.io' },
                method: req.method(),
                body: req.postData() ?? undefined,
              }),
              { DB, ...limits },
            );
        const data = await response.json();
        if (data.payload && state.corrupt) delete data.payload.memberships;
        await route.fulfill({
          status: response.status,
          json: data,
          headers: {
            'access-control-allow-origin': '*',
            'access-control-allow-headers': 'authorization,content-type',
          },
        });
      });
    },
  };
  return state;
}

const tables = [
  'workouts',
  'wods',
  'movements',
  'oneRepMaxes',
  'bodyWeights',
  'memberships',
  'attendances',
  'reminders',
  'settings',
  'levelConfig',
];
export async function snapshot(page: Page) {
  return page.evaluate(
    (names) =>
      new Promise<Record<string, unknown[]>>((resolve, reject) => {
        const open = indexedDB.open('mel-db');
        open.onsuccess = () => {
          const tx = open.result.transaction(names);
          const data: Record<string, unknown[]> = {};
          for (const name of names) {
            const request = tx.objectStore(name).getAll();
            request.onsuccess = () => {
              data[name] = request.result;
            };
          }
          tx.oncomplete = () => {
            open.result.close();
            resolve(JSON.parse(JSON.stringify(data)));
          };
          tx.onabort = () => reject(tx.error);
        };
      }),
    tables,
  );
}

export async function seed(page: Page) {
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('mel-db');
        open.onsuccess = () => {
          const tx = open.result.transaction(
            ['settings', 'levelConfig', 'memberships', 'reminders', 'oneRepMaxes', 'bodyWeights'],
            'readwrite',
          );
          const now = new Date().toISOString();
          const entry = { id: 'qa', date: now.slice(0, 10), updatedAt: now, deleted: false };
          tx.objectStore('settings').put({
            id: 'main',
            units: 'kg',
            sex: 'male',
            theme: 'dark',
            targetWeightKg: 80,
            weeklyGoal: 4,
            timerHistory: [{ id: 'sample', date: now, mode: 'fortime', seconds: 43, plannedSeconds: null }],
          });
          tx.objectStore('levelConfig').put({
            id: 'main',
            baselineCount: 97,
            ladder: [{ name: 'QA', threshold: 0, icon: '+' }],
          });
          tx.objectStore('memberships').put({
            ...entry,
            type: 'limited',
            totalSessions: 10,
            startDate: '2020-01-01',
            expiryDate: '2099-01-01',
            price: null,
            currency: 'RUB',
            linkedGymId: null,
          });
          tx.objectStore('reminders').put({
            ...entry,
            title: 'QA',
            type: 'custom',
            notes: '',
            notifyDaysBefore: 1,
            recurrence: null,
            amount: null,
            currency: null,
            linkedGymId: null,
          });
          tx.objectStore('oneRepMaxes').put({
            ...entry,
            movementId: 'Back Squat',
            weightKg: 111,
            estimated: false,
          });
          tx.objectStore('bodyWeights').put({ ...entry, weightKg: 89 });
          tx.oncomplete = () => {
            open.result.close();
            resolve();
          };
          tx.onabort = () => reject(tx.error);
        };
      }),
  );
  await page.reload();
}
