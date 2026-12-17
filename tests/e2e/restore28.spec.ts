import { test, expect, type Page } from '@playwright/test';
import { vault, snapshot } from '../fixtures/vault';

const go = (p: Page, path: string) => p.goto('./#/' + path);
const click = (p: Page, name: string) => p.getByRole('button', { name, exact: true }).click();
async function skill(page: Page, name: string) {
  await go(page, 'athlete');
  await click(page, 'Навыки');
  await click(page, '+ Добавить навык');
  await page.getByLabel('Название навыка').fill(name);
  await click(page, 'Сохранить навык');
  await expect(page.getByText(name, { exact: true })).toBeVisible();
}
test('first launch can stay local and does not reset counters', async ({ page }) => {
  await page.route('https://**', (r) => r.abort());
  await go(page, '');
  await click(page, 'Начать с нуля');
  await expect(page.getByText('Первый запуск')).toHaveCount(0);
  await page.reload();
  await expect(page.getByText('Тренировка на сегодня →')).toBeVisible();
  await expect(page.getByText('Первый запуск')).toHaveCount(0);
  await go(page, 'membership');
  await expect(page.getByText('0 до 45REP · 0 в 45REP', { exact: true })).toBeVisible();
});
test('new phone, divergent edits, reload, review and explicit conflict resolution', async ({
  page: a,
  browser,
  baseURL,
}) => {
  const api = vault();
  const context = await browser.newContext({
    baseURL,
    serviceWorkers: 'block',
    viewport: { width: 320, height: 680 },
  });
  try {
    const b = await context.newPage();
    for (const p of [a, b]) {
      await p.route('https://**', (r) => r.abort());
      await api.attach(p);
      p.on('dialog', (d) => d.accept());
    }
    await skill(a, 'Исходный навык');
    await go(a, 'settings');
    await click(a, 'Создать облачное хранилище');
    await click(a, 'Показать ключ восстановления');
    const key = await a.locator('code').innerText();
    await go(b, '');
    await click(b, 'Перенести журнал');
    await b.getByPlaceholder('64 символа').fill(key);
    await click(b, 'Подключить существующие копии');
    await click(b, 'Сравнить с телефоном');
    await expect(b.getByRole('row').filter({ hasText: 'Навыки' })).toContainText('Навыки01');
    expect(await b.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    await click(b, 'Восстановить');
    await expect(b.getByText('Журнал восстановлен')).toBeVisible();
    await go(b, 'settings');
    await click(b, 'Создать копию сейчас');
    await expect(b.getByText('Копия сохранена')).toBeVisible();
    expect(api.posts).toBe(1);
    await skill(a, 'Изменение А');
    await go(a, 'settings');
    await click(a, 'Создать копию сейчас');
    await expect(a.getByText('Состав и размер № 2')).toBeVisible();
    await skill(b, 'Изменение Б');
    await go(b, 'settings');
    const before = await snapshot(b);
    await click(b, 'Создать копию сейчас');
    await expect(b.getByText(/В облаке другая версия/)).toBeVisible();
    expect(await snapshot(b)).toEqual(before);
    await b.reload();
    await expect(b.getByText(/В облаке другая версия/)).toBeVisible();
    await b.getByRole('button', { name: 'Сравнить с телефоном' }).first().click();
    await expect(b.getByText('Настройки различаются')).toBeVisible();
    await click(b, 'Сохранить этот телефон новой версией');
    await expect(b.getByText('Состав и размер № 3')).toBeVisible();
    await click(a, 'Обновить');
    await expect(a.getByText(/В облаке другая версия/)).toBeVisible();
    await a.getByRole('button', { name: 'Сравнить с телефоном' }).first().click();
    await click(a, 'Восстановить');
    await expect(a.getByText('Данные восстановлены')).toBeVisible();
    await go(a, 'athlete');
    await click(a, 'Навыки');
    await expect(a.getByText('Изменение Б', { exact: true })).toBeVisible();
    await expect(a.getByText('Изменение А', { exact: true })).toHaveCount(0);
  } finally {
    await context.close();
  }
});
test('a change after review cancels restoration and a legacy token reuses its verified digest', async ({
  page,
}) => {
  const api = vault();
  await page.route('https://**', (r) => r.abort());
  await api.attach(page);
  await skill(page, 'До сравнения');
  await go(page, 'settings');
  await click(page, 'Создать облачное хранилище');
  await expect(page.getByText('Состав и размер № 1')).toBeVisible();
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve) => {
      const r = indexedDB.open('mel-db');
      r.onsuccess = () => resolve(r.result);
    });
    const tx = db.transaction('auth', 'readwrite'),
      table = tx.objectStore('auth'),
      r = table.get('cloudflare-backup-key');
    r.onsuccess = () => {
      const token = r.result;
      delete token.backupVersion;
      table.put(token);
    };
    await new Promise<void>((resolve) => {
      tx.oncomplete = () => resolve();
    });
    db.close();
  });
  await page.reload();
  await click(page, 'Сравнить с телефоном');
  await expect(page.getByText('Настройки совпадают')).toBeVisible();
  await click(page, 'Тёмная');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  page.once('dialog', (d) => d.accept());
  await click(page, 'Восстановить');
  await expect(page.getByText(/данные изменились/i).first()).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await click(page, 'Создать копию сейчас');
  await expect(page.getByText('Состав и размер № 2')).toBeVisible();
});
