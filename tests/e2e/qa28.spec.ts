import { test, expect } from '@playwright/test';
import { seed, snapshot, vault } from '../fixtures/vault';

test.beforeEach(async ({ page }) => {
  await page.route('https://**', (r) => r.abort());
  await page.setViewportSize({ width: 320, height: 680 });
});

test('BACKUP-01 same counts expose edited values, cancellation preserves the phone', async ({ page }) => {
  const api = vault();
  await api.attach(page);
  const click = (name: string) => page.getByRole('button', { name, exact: true }).click();
  await page.goto('./#/settings');
  await expect(page.getByText('Создать облачное хранилище')).toBeVisible();
  await seed(page);
  await click('Создать облачное хранилище');
  await expect(page.getByText('Состав и размер № 1')).toBeVisible();
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve) => {
      const r = indexedDB.open('mel-db');
      r.onsuccess = () => resolve(r.result);
    });
    const tx = db.transaction(['bodyWeights', 'memberships', 'reminders'], 'readwrite');
    for (const [table, patch] of Object.entries({
      bodyWeights: { weightKg: 85 },
      memberships: { totalSessions: 8 },
      reminders: { title: 'Оплата' },
    })) {
      const store = tx.objectStore(table),
        q = store.get('qa');
      q.onsuccess = () => store.put({ ...q.result, ...patch });
    }
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error);
    });
    db.close();
  });
  const before = await snapshot(page);
  await click('Сравнить с телефоном');
  await expect(page.getByText('Настройки совпадают')).toBeVisible();
  const weight = before.bodyWeights[0] as { date: string; weightKg: number };
  expect(weight.weightKg).toBe(85);
  await expect(
    page
      .locator('section')
      .filter({ has: page.getByRole('heading', { name: 'Замеры веса · 1' }) })
      .last(),
  ).toContainText(weight.date.split('-').reverse().join('.'));
  await expect(page.getByText('85 кг → 89 кг')).toBeVisible();
  await expect(page.getByText('8 → 10')).toBeVisible();
  await expect(page.getByText('Оплата → QA')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  let warning = '';
  page.once('dialog', async (d) => {
    warning = d.message();
    await d.dismiss();
  });
  await click('Восстановить');
  await expect.poll(() => warning).toContain('Замеры веса');
  expect(warning).toContain('Напоминания');
  expect(warning).toContain('Абонементы');
  expect(await snapshot(page)).toEqual(before);
  expect(api.posts).toBe(1);
});
