import { test, expect, type Page } from '@playwright/test';

const go = (p: Page, path: string) => p.goto('/#/' + path);
const click = (p: Page, name: string) => p.getByRole('button', { name, exact: true }).click();
const errors = new WeakMap<Page, string[]>();
test.beforeEach(async ({ page }) => {
  errors.set(page, []);
  page.on('pageerror', (e) => errors.get(page)!.push(e.message));
  await page.route('https://**', (route) => route.abort());
});
test.afterEach(({ page }) => {
  expect(errors.get(page)).toEqual([]);
});

async function custom(page: Page, name: string) {
  await go(page, 'log');
  await click(page, '+ Свой комплекс');
  await page.locator('[data-workout-name]').fill(name);
}

test('static screens, WOD, themes, mobile layout', async ({ page }) => {
  for (const [label, theme, width, height] of [
    ['Светлая', 'light', 390, 844],
    ['Тёмная', 'dark', 844, 390],
  ] as const) {
    await page.setViewportSize({ width, height });
    await go(page, 'settings');
    await click(page, label);
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    for (const path of [
      '',
      'history',
      'records',
      'stats',
      'log',
      'wod/girl-fran',
      'benchmarks',
      'strength',
      'athlete',
      'timer?sequence=1',
      'templates',
      'session?edit=1',
      'calculator',
      'timer',
      'membership',
      'reminders',
      'calendar',
      'movements',
      'bodyweight',
      'settings',
      'export',
      'search',
    ]) {
      await go(page, path);
      await page.reload();
      await expect(page.locator('#root button').first(), path).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(
        width,
      );
      if (['stats', 'calendar'].includes(path)) {
        await click(page, 'Предыдущий месяц');
        await click(page, 'Следующий месяц');
      }
    }
    await expect(page.getByLabel('Закрыть поиск')).toBeVisible();
  }
  await go(page, 'wod/girl-fran');
  await click(page, 'Записать первый результат');
  await expect(page.locator('h2')).toContainText('Fran');
});

test('custom result, search, PR, edit and delete', async ({ page }) => {
  await custom(page, '');
  await click(page, 'Сохранить');
  await expect(page.getByText(/Укажите название комплекса/)).toBeVisible();
  await page.locator('[data-workout-name]').fill('QA Fran');
  await page.getByLabel('Минуты').fill('1');
  await page.getByLabel('Секунды').fill('75');
  await click(page, 'Сохранить');
  await expect(page).toHaveURL(/pr-celebration/);
  await expect(page.getByText('2:15')).toBeVisible();
  await page.reload();
  await expect(page.getByText('QA Fran')).toBeVisible();
  await go(page, 'calendar');
  await expect(page.getByText('QA Fran')).toBeVisible();
  await go(page, 'stats');
  await expect(page.getByText('Рекордов').locator('..')).toContainText('1');
  await go(page, 'search');
  await page.getByLabel(/Поиск по/).fill('QA Fran');
  await expect(page.getByText('QA Fran')).toBeVisible();
  await go(page, 'records');
  await page.getByText('QA Fran').click();
  await expect(page).toHaveURL(/entry/);
  await page.getByLabel('Секунды').fill('14');
  await click(page, 'Сохранить');
  await expect(page).toHaveURL(/#\/$/);
  await go(page, 'history');
  await page.getByText('2:14', { exact: false }).first().click();
  page.once('dialog', (d) => d.accept());
  await click(page, 'Удалить запись');
  await expect(page).toHaveURL(/history/);
  await page.reload();
  await expect(page.getByText('QA Fran')).toHaveCount(0);
});

for (const format of ['ForTime', 'AMRAP', 'EMOM', 'RFT', 'Chipper', 'Strength', 'Other']) {
  test('save ' + format, async ({ page }) => {
    await custom(page, 'QA ' + format);
    await page.locator('select').first().selectOption(format);
    await page.locator('input[inputmode=numeric],input[inputmode=decimal]').first().fill('4');
    await click(page, 'Сохранить');
    await expect(page).toHaveURL(/pr-celebration/);
    await go(page, 'history');
    await page.getByText('QA ' + format).click();
    await expect(page.locator('select').first()).toHaveValue(format);
  });
}

test('new profile and attendance', async ({ page }) => {
  await go(page, 'membership');
  await expect(page.getByText('0 до 45REP · 0 в 45REP', { exact: true })).toBeVisible();
  await click(page, 'Отметить посещение без WOD');
  await expect(page.getByText('Посещений для уровня: 1')).toBeVisible();
  await go(page, '');
  await expect(page.getByText('Посещение зала · без WOD')).toBeVisible();
  await expect(page.getByText('1 / 3')).toBeVisible();
});

test('pause survives navigation and reload', async ({ page }) => {
  await go(page, 'timer');
  await click(page, 'For Time');
  await click(page, 'Отсчёт 10 секунд перед стартом');
  await click(page, 'Старт');
  await click(page, 'Пауза');
  await go(page, 'history');
  await expect(page.getByText('История').first()).toBeVisible();
  await go(page, 'timer');
  await page.reload();
  await expect(page.getByText('Продолжить')).toBeVisible();
});

for (const [mode, seconds, format, plan] of [
  ['For Time', 65, 'ForTime', '1:05'],
  ['AMRAP', 720, 'AMRAP', '12:00'],
  ['EMOM', 600, 'EMOM', '10 × 60'],
  ['Tabata', 230, 'Other', '8 × 20'],
] as const) {
  test('timer ' + mode, async ({ page }) => {
    await page.clock.install();
    await page.setViewportSize({ width: 844, height: 390 });
    await go(page, 'timer');
    await click(page, mode);
    await click(page, 'Отсчёт 10 секунд перед стартом');
    await click(page, 'Старт');
    await expect(page.locator('.timer-digits')).toBeVisible();
    await go(page, 'history');
    await page.clock.fastForward((seconds - 2) * 1000);
    await go(page, 'timer');
    await expect(page.getByText('Пауза')).toBeVisible();
    await page.reload();
    await page.clock.fastForward(2500);
    if (mode === 'For Time') await click(page, 'Финиш');
    await expect(page.getByText(/^Время:/)).toBeVisible();
    await click(page, 'Только в историю таймера');
    await expect(page.getByText('Время сохранено')).toBeDisabled();
    await page.reload();
    await expect(page.getByText('Время сохранено')).toBeDisabled();
    await click(page, 'Записать тренировку');
    await expect(page.locator('select').first()).toHaveValue(format);
    if (mode === 'For Time') await expect(page.locator('textarea')).toHaveValue(/Время таймера: 1:0[5-9]/);
    else await expect(page.locator('textarea')).toHaveValue(new RegExp(plan));
    await go(page, 'timer');
    await click(page, 'Сбросить таймер');
    await expect(page.getByLabel('Удалить замер')).toHaveCount(1);
    page.once('dialog', (d) => d.accept());
    await click(page, 'Удалить замер');
    await expect(page.getByLabel('Удалить замер')).toHaveCount(0);
  });
}
test('zero duration and preset', async ({ page }) => {
  await go(page, 'timer');
  page.once('dialog', (d) => d.accept('QA preset'));
  await click(page, '+ Сохранить пресет');
  for (let i = 0; i < 12; i++) await page.getByText('−', { exact: true }).first().click();
  await expect(page.getByText('Старт', { exact: true })).toBeDisabled();
  await click(page, 'QA preset');
  await expect(page.getByText('Старт', { exact: true })).toBeEnabled();
});
test('draft survives reload', async ({ page }) => {
  await custom(page, 'QA draft');
  await page.locator('textarea').fill('test note');
  await page.reload();
  await click(page, 'Продолжить запись');
  await expect(page.locator('[data-workout-name]')).toHaveValue('QA draft');
  await expect(page.locator('textarea')).toHaveValue('test note');
});

test('photo draft, scaling, resume, save and discard', async ({ page }) => {
  await custom(page, 'Photo QA');
  await click(page, 'Scaled');
  await page.getByText('Засчитать как посещение').click();
  await page.getByLabel('Секунды').fill('37');
  await page.locator('input[type=file]').setInputFiles('public/icon-192.png');
  await expect(page.getByText('Черновик сохранён')).toBeVisible();
  await click(page, 'Закрыть');
  await expect(page.getByText('Тренировки сегодня')).toBeVisible();
  await go(page, 'log');
  await click(page, 'Продолжить запись');
  await expect(page.getByAltText('Фото результата')).toBeVisible();
  await expect(page.getByLabel('Секунды')).toHaveValue('37');
  await expect(page.getByText('Scaled', { exact: true })).toHaveClass(/bg-accent/);
  await click(page, 'Сохранить');
  await expect(page).toHaveURL(/pr-celebration/);
  await go(page, 'membership');
  await expect(page.getByText('Посещений для уровня: 0')).toBeVisible();
  await custom(page, 'Discard me');
  await page.reload();
  page.once('dialog', (d) => d.accept());
  await click(page, 'Удалить черновик');
  await expect(page.getByText('+ Свой комплекс')).toBeVisible();
});

import { seed, snapshot, vault } from '../fixtures/vault';
import { randomBytes } from 'node:crypto';

test('restore all tables, reject damaged snapshots, isolate keys and retry', async ({ page, browser }) => {
  const api = vault();
  await api.attach(page);
  await go(page, 'membership');
  await expect(page.getByText('Отметить посещение без WOD')).toBeVisible();
  await seed(page);
  await expect(page.getByText('Посещений для уровня: 97')).toBeVisible();
  await go(page, '');
  await expect(page.getByText('0 / 4')).toBeVisible();
  await custom(page, 'Vault test');
  await page.getByLabel('Секунды').fill('12');
  await click(page, 'Сохранить');
  await expect(page).toHaveURL(/pr-celebration/);
  await go(page, 'membership');
  await expect(page.getByText(/осталось 9/)).toBeVisible();
  await click(page, 'Отметить посещение без WOD');
  await expect(page.getByText(/осталось 8/)).toBeVisible();
  await expect(page.getByText('97 до 45REP · 2 в 45REP')).toBeVisible();
  await go(page, '');
  await expect(page.getByText('1 / 4')).toBeVisible();
  await click(page, 'Добавить блок');
  await click(page, '+ Свой комплекс');
  await page.locator('[data-workout-name]').fill('Vault strength');
  await page.getByLabel('Формат').selectOption('Strength');
  await click(page, 'Добавить подход');
  for (const n of [1, 2]) {
    await page.getByLabel('Вес подхода ' + n).fill(String(80 + n));
    await page.getByLabel('Повторы подхода ' + n).fill('5');
  }
  await click(page, 'Сохранить');
  await expect(page).toHaveURL(/pr-celebration/);
  await go(page, '');
  await click(page, 'В шаблоны');
  await page.getByLabel('Название шаблона').fill('Backup plan');
  await click(page, 'Сохранить шаблон');
  await expect(page.getByText('Backup plan')).toBeVisible();
  await go(page, 'settings');
  const expected = await snapshot(page);
  expect(expected.workouts).toHaveLength(2);
  api.fail = true;
  await click(page, 'Создать облачное хранилище');
  await expect(page.getByText('Ошибка резервирования')).toBeVisible();
  api.fail = false;
  await click(page, 'Создать копию сейчас');
  await expect(page.getByText('Восстановить', { exact: true })).toBeVisible();
  await click(page, 'Показать ключ восстановления');
  const key = await page.locator('code').innerText();
  const context = await browser.newContext({ serviceWorkers: 'block', baseURL: 'http://127.0.0.1:4173' });
  try {
    const fresh = await context.newPage();
    fresh.on('pageerror', (e) => errors.get(page)!.push(e.message));
    await api.attach(fresh);
    await go(fresh, 'settings');
    const input = fresh.getByPlaceholder('64 символа');
    await input.fill(randomBytes(32).toString('hex'));
    await click(fresh, 'Подключить существующие копии');
    await expect(fresh.getByText(/по этому ключу не найдены/)).toBeVisible();
    await input.fill(key);
    await click(fresh, 'Подключить существующие копии');
    await expect(fresh.getByText('Сравнить с телефоном', { exact: true })).toBeVisible();
    await fresh.reload();
    await click(fresh, 'Создать копию сейчас');
    await expect(fresh.getByText(/Сначала восстановите/)).toBeVisible();
    const before = await snapshot(fresh);
    api.corrupt = true;
    fresh.on('dialog', (d) => d.accept());
    await click(fresh, 'Сравнить с телефоном');
    await expect(fresh.getByText(/Некорректная копия/).first()).toBeVisible();
    expect(await snapshot(fresh)).toEqual(before);
    api.corrupt = false;
    await click(fresh, 'Сравнить с телефоном');
    await click(fresh, 'Восстановить');
    await expect(fresh.getByText('Данные восстановлены')).toBeVisible();
    await fresh.reload();
    await expect(fresh.locator('html')).toHaveAttribute('data-theme', 'dark');
    expect(await snapshot(fresh)).toEqual(expected);
    await go(fresh, 'templates');
    await click(fresh, 'Начать тренировку');
    await expect(fresh.getByLabel('Вес подхода 2')).toHaveValue('');
    await go(fresh, 'timer');
    await expect(fresh.getByText('0:43')).toBeVisible();
  } finally {
    await context.close();
  }
});

test('do not auto-upload an empty profile', async ({ page }) => {
  const api = vault();
  await api.attach(page);
  await go(page, 'settings');
  await click(page, 'Создать облачное хранилище');
  await expect(page.getByText('Восстановить', { exact: true })).toBeVisible();
  await click(page, 'Тёмная');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { value: 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(page.getByText(/пустого журнала/i)).toBeVisible();
  expect(api.posts).toBe(1);
});

test('timer invokes screen lock, signals and release', async ({ page }) => {
  await page.addInitScript(() => {
    const mark = (key: string) => sessionStorage.setItem(key, 'yes');
    Object.defineProperty(navigator, 'wakeLock', {
      value: {
        request: async () => {
          mark('wake');
          return { release: async () => mark('release') };
        },
      },
    });
    const start = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (when) {
      mark('sound');
      return start.call(this, when);
    };
  });
  await go(page, 'timer');
  await click(page, 'Отсчёт 10 секунд перед стартом');
  await click(page, 'Старт');
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem('sound'))).toBe('yes');
  await click(page, 'Пауза');
  await expect
    .poll(() => page.evaluate(() => [sessionStorage.getItem('wake'), sessionStorage.getItem('release')]))
    .toEqual(['yes', 'yes']);
});

test('first attempt and improvement', async ({ page }) => {
  for (const [seconds, label] of [
    ['45', 'Первый результат'],
    ['42', 'Рекорд · −0:03'],
  ]) {
    await custom(page, 'Attempt');
    await page.getByLabel('Секунды').fill(seconds);
    await click(page, 'Сохранить');
    await expect(page.getByText(label, { exact: true })).toBeVisible();
  }
});

test('offline PWA reload', async ({ browser }) => {
  const ctx = await browser.newContext({ baseURL: 'http://127.0.0.1:4173', serviceWorkers: 'allow' });
  try {
    const p = await ctx.newPage();
    await ctx.route('https://**', (route) => route.abort());
    await go(p, '');
    await p.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await ctx.setOffline(true);
    await p.reload();
    await expect(p.getByText('Тренировки сегодня')).toBeVisible();
    await expect
      .poll(() =>
        p.evaluate(async () => (await document.fonts.load('16px "Inter Variable"', 'Тренировка')).length),
      )
      .toBeGreaterThan(0);
    await click(p, 'Шаблоны тренировок');
    await click(p, 'Создать шаблон');
    await click(p, 'Добавить блок');
    await click(p, '+ Свой комплекс');
    await p.getByLabel('Название блока 1').fill('Без сети');
    await p.getByLabel('Название шаблона').fill('Офлайн');
    await click(p, 'Сохранить шаблон');
    await expect(p.getByText('Офлайн', { exact: true })).toBeVisible();
    await p.reload();
    await click(p, 'Начать тренировку');
    await expect(p.getByLabel('Название блока 1')).toHaveValue('Без сети');
    await go(p, 'benchmarks');
    await p.reload();
    await p.getByRole('button', { name: /Fran/ }).click();
    await expect(p.getByText('Записать первый результат')).toBeVisible();
  } finally {
    await ctx.close();
  }
});

test('analytics never renders empty state for populated month', async ({ page }) => {
  await custom(page, 'Month');
  await click(page, 'Сохранить');
  await expect(page).toHaveURL(/#\/$/);
  await page.evaluate(() => {
    new MutationObserver((records) => {
      for (const r of records)
        for (const node of r.addedNodes) {
          if (node.textContent?.includes('За этот месяц пока пусто')) sessionStorage.setItem('flash', 'yes');
        }
    }).observe(document.body, { childList: true, subtree: true });
  });
  for (let i = 0; i < 3; i++) {
    await go(page, 'stats');
    await expect(page.getByText('Чаще всего')).toBeVisible();
    await go(page, '');
    await expect(page.getByText('Тренировки сегодня')).toBeVisible();
  }
  expect(await page.evaluate(() => sessionStorage.getItem('flash'))).toBeNull();
});

test('upgrade v3 profile without rewriting history or photos', async ({ page }) => {
  await page.goto('/manifest.webmanifest');
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const req = indexedDB.open('mel-db', 30); // Dexie version 3
        req.onupgradeneeded = () => {
          const db = req.result;
          for (const name of [
            'workouts',
            'wods',
            'movements',
            'oneRepMaxes',
            'bodyWeights',
            'photos',
            'settings',
            'auth',
            'syncMeta',
            'memberships',
            'attendances',
            'reminders',
            'levelConfig',
          ]) {
            const table = db.createObjectStore(name, { keyPath: 'id' });
            if (name === 'levelConfig')
              table.put({ id: 'main', baselineCount: 97, ladder: [{ name: 'QA', threshold: 0, icon: '+' }] });
            if (name === 'photos') table.put({ id: 'test', blob: new Blob(['sample']) });
          }
        };
        req.onsuccess = () => {
          req.result.close();
          resolve();
        };
        req.onerror = () => reject(req.error);
      }),
  );
  await go(page, 'membership');
  await expect(page.getByText('97 до 45REP · 0 в 45REP')).toBeVisible();
  await go(page, '');
  await expect(page.getByText('0 / 3')).toBeVisible();
  expect(
    await page.evaluate(
      () =>
        new Promise((resolve) => {
          const r = indexedDB.open('mel-db');
          r.onsuccess = () => {
            const req = r.result.transaction('photos').objectStore('photos').get('test');
            req.onsuccess = () => resolve(req.result.blob.text());
          };
        }),
    ),
  ).toBe('sample');
});

test('movement search, strength, percentages and body weight', async ({ page }) => {
  await go(page, 'movements');
  await page.getByPlaceholder('Поиск движения').fill('pull-up');
  await expect(page.getByText('Подтягивание', { exact: true })).toBeVisible();
  await go(page, 'records');
  await page.getByText('Back Squat', { exact: true }).click();
  await page.getByLabel('Вес, кг').fill('100');
  await click(page, 'Сохранить');
  await expect(page.getByText('100 кг')).toBeVisible();
  await go(page, 'calculator');
  await expect(page.getByPlaceholder('Введите 1ПМ')).toHaveValue('100');
  await expect(page.getByText('80%').locator('..')).toContainText('80 кг');
  await go(page, 'bodyweight');
  await click(page, 'Новое взвешивание');
  await page.getByPlaceholder('напр. 82.5').fill('81.5');
  await click(page, 'Сохранить');
  await expect(page.getByText('81.5 кг').first()).toBeVisible();
  await page.reload();
  await expect(page.getByText('81.5 кг').first()).toBeVisible();
});

test('reminder, ICS, JSON, CSV and import', async ({ page }) => {
  await go(page, 'reminders');
  await page.getByText('Добавить', { exact: true }).last().click();
  await page.getByLabel('Название').fill('QA event');
  await click(page, 'Сохранить');
  await expect(page.getByText('QA event')).toBeVisible();
  const download = async (button: string) => {
    const event = page.waitForEvent('download');
    await click(page, button);
    return await event;
  };
  expect((await download('Добавить в календарь')).suggestedFilename()).toMatch(/\.ics$/);
  await go(page, 'export');
  const json = await download('Экспорт в JSON');
  expect((await download('Экспорт в CSV')).suggestedFilename()).toMatch(/\.csv$/);
  page.once('dialog', (d) => d.accept());
  await page.locator('input[type=file]').setInputFiles({
    name: 'qa.json',
    mimeType: 'application/json',
    buffer: await (await import('node:fs/promises')).readFile(await json.path()),
  });
  await expect(page.getByText('Импорт завершён успешно.')).toBeVisible();
  await go(page, 'reminders');
  await expect(page.getByText('QA event')).toBeVisible();
});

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
test('local Worker enforces vault scope, size and version retention', async () => {
  const api = vault();
  const key = randomBytes(32).toString('hex');
  const unrelated = randomBytes(32).toString('hex');
  expect((await api.request('backups', 'bad')).status).toBe(401);
  expect((await api.request('backup', key, 'X'.repeat(750001))).status).toBe(413);
  for (let n = 1; n <= 31; n++) {
    const payload = { ...sample, n };
    const result = await api.request('backup?base=' + (n - 1), key, JSON.stringify(payload));
    expect((await result.json()).version).toBe(n);
  }
  const versions = (await (await api.request('backups', key)).json()).backups;
  expect(versions).toHaveLength(30);
  expect(versions[0].version).toBe(31);
  expect((await api.request('backup?version=1', key)).status).toBe(404);
  expect((await api.request('backup?version=31', unrelated)).status).toBe(404);
});

test('API rejects bare keys, incomplete snapshots, bad versions and duplicate writes', async () => {
  const api = vault();
  const key = randomBytes(32).toString('hex');
  const body = JSON.stringify(sample);
  expect((await api.request('backups', key, undefined, true)).status).toBe(401);
  expect((await api.request('backup', key, '{"schema":2}')).status).toBe(400);
  expect((await api.request('backup?version=0', key)).status).toBe(400);
  expect((await api.request('backup', key, body)).status).toBe(201);
  expect((await api.request('backup', key, body)).status).toBe(200);
  expect((await (await api.request('backups', key)).json()).backups).toHaveLength(1);
});

test('each rate limit rejects before write', async () => {
  const key = randomBytes(32).toString('hex');
  for (const name of ['IP', 'READ', 'WRITE', 'CREATE']) {
    const api = vault(name);
    const res =
      name === 'READ'
        ? await api.request('backups', key)
        : await api.request('backup', key, JSON.stringify(sample));
    expect(res.status).toBe(429);
    expect(res.headers.get('Retry-After')).toBe('60');
    if (name === 'WRITE' || name === 'CREATE')
      expect((await (await api.request('backups', key)).json()).backups).toEqual([]);
  }
});

test('429 preserves local settings and shows retry instructions', async ({ page }) => {
  const api = vault('WRITE');
  await api.attach(page);
  await go(page, 'settings');
  await expect(page.getByText('Создать облачное хранилище')).toBeVisible();
  const before = await snapshot(page);
  await click(page, 'Создать облачное хранилище');
  await expect(page.getByText(/Повторите через минуту/)).toBeVisible();
  expect(await snapshot(page)).toEqual(before);
});

test('unconfirmed write cannot display success', async ({ page }) => {
  await page.route('https://45rep-backup.uniblp1.workers.dev/**', (route) =>
    route.fulfill({
      status: 200,
      body: '<html>Unavailable</html>',
      contentType: 'text/html',
      headers: { 'access-control-allow-origin': '*' },
    }),
  );
  await go(page, 'settings');
  await click(page, 'Создать облачное хранилище');
  await expect(page.getByText(/Сервис не подтвердил операцию/)).toBeVisible();
  await expect(page.getByText('Копия сохранена')).toHaveCount(0);
});

test('two writers cannot both advance the same backup version', async () => {
  const api = vault(),
    key = randomBytes(32).toString('hex');
  const put = (base: number, marker: string) =>
    api.request('backup?base=' + base, key, JSON.stringify({ ...sample, marker }));
  expect((await put(0, 'start')).status).toBe(201);
  const pair = await Promise.all([put(1, 'first'), put(1, 'second')]);
  expect(pair.map((r) => r.status).sort()).toEqual([201, 409]);
  expect((await api.request('backup', key, JSON.stringify(sample))).status).toBe(409);
  expect((await (await api.request('backups', key)).json()).backups).toHaveLength(2);
});
