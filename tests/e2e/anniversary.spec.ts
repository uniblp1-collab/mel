import { test, expect } from '@playwright/test';

test('anniversary, repeat, arbitrary years and reversed comparison', async ({ page }) => {
  await page.route('https://**', (r) => r.abort());
  await page.clock.setFixedTime(new Date(2026, 2, 1, 12));
  await page.goto('/#/stats');
  await expect(page.getByText('За этот месяц пока пусто')).toBeVisible();
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve) => {
      const req = indexedDB.open('mel-db');
      req.onsuccess = () => resolve(req.result);
    });
    const tx = db.transaction('workouts', 'readwrite');
    for (const [id, date, timeSeconds] of [
      ['old', '2023-10-10', 360],
      ['recent', '2026-02-28', 300],
      ['birthday', '2025-03-01', 315],
      ['hidden', '2025-03-01', 205],
      ['second', '2025-03-01', 400],
    ] as const) {
      tx.objectStore('workouts').put({
        id,
        date,
        createdAt: date,
        updatedAt: date,
        deleted: id === 'hidden',
        wodId: id === 'second' ? null : 'girl-fran',
        customName: id === 'second' ? 'Гребля' : null,
        format: 'ForTime',
        resultType: 'time',
        result: { timeSeconds },
        scaling: 'rx',
        track: 'metcon',
        notes: '',
      });
    }
    await new Promise<void>((resolve) => {
      tx.oncomplete = () => resolve();
    });
    db.close();
  });
  await page.goto('/#/');
  await page.reload();
  const section = page.getByRole('region', { name: 'В этот день год назад' });
  await expect(section).toContainText('5:15');
  await expect(section).toContainText('Гребля');
  await expect(section).not.toContainText('3:25');
  await section.getByRole('button', { name: /Fran.*5:15/ }).click();
  await expect(page).toHaveURL(/entry\/birthday/);
  await page.goBack();
  await section.getByRole('button', { name: 'Повторить Fran' }).click();
  await expect(page.getByLabel('Секунды')).toHaveValue('');
  await expect(page.locator('h2')).toContainText('Fran');
  await page.goto('/#/benchmarks');
  await page.getByLabel('Базовый год').selectOption('2023');
  await page.reload();
  const row = page.getByRole('button', { name: /Rx · For Time/ });
  await expect(row).toContainText('Быстрее на 1:00');
  await page.getByLabel('Год сравнения').selectOption('2023');
  await expect(page.getByLabel('Базовый год')).toHaveValue('2026');
  await expect(row).toContainText('Медленнее на 1:00');
  await page.getByLabel('Базовый год').selectOption('2024');
  await expect(row).toContainText('—');
  await expect(row).not.toContainText('Медленнее');
  await page.clock.setFixedTime(new Date(2028, 1, 29, 12));
  await page.goto('/#/');
  await expect(page.getByText('Тренировки сегодня')).toBeVisible();
  await expect(section).toHaveCount(0);
});
