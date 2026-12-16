import { test, expect } from '@playwright/test';
test('annual profile uses visits, not blocks, and distinguishes missing data', async ({ page }) => {
  await page.route('https://**', (r) => r.abort());
  await page.setViewportSize({ width: 320, height: 680 });
  await page.goto('/#/stats');
  await page.getByText('Профиль атлета').click();
  await expect(page.getByText('За этот период записей пока нет.')).toBeVisible();
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve) => {
      const req = indexedDB.open('mel-db');
      req.onsuccess = () => resolve(req.result);
    });
    const tx = db.transaction(['workouts', 'attendances'], 'readwrite');
    const base = {
      date: '2024-02-29',
      deleted: false,
      format: 'ForTime',
      track: 'metcon',
      resultType: 'time',
      result: { timeSeconds: 80 },
      scaling: 'rx',
      wodId: null,
      notes: '',
      customName: 'Тест',
      createdAt: '2024-02-29T10:00:00Z',
      updatedAt: '2024-02-29T10:00:00Z',
    };
    for (const entry of [
      { id: 'root', rpe: 8, isPR: true, prDeltaLabel: 'Первый результат' },
      {
        id: 'child',
        parentWorkoutId: 'root',
        countsAsTraining: false,
        format: 'Strength',
        resultType: 'weight_reps',
        result: { weightKg: 80, reps: 5 },
        isPR: true,
        prDeltaLabel: 'Рекорд · +5 кг',
      },
      { id: 'nocount', countsAsTraining: false, rpe: 6 },
      { id: 'old', date: '2023-02-28' },
      { id: 'removed', deleted: true, rpe: 1 },
    ]) {
      tx.objectStore('workouts').put({ ...base, ...entry });
    }
    tx.objectStore('attendances').put({ id: 'extra', date: '2024-02-29', deleted: false, note: '' });
    await new Promise<void>((resolve) => {
      tx.oncomplete = () => resolve();
    });
    db.close();
  });
  await page.reload();
  await page.getByLabel('Год отчёта').selectOption('2024');
  await expect(page.getByText('Активных дней · 1')).toBeVisible();
  await expect(page.getByText('+1 к тому же периоду 2023 года')).toBeVisible();
  await expect(page.getByText('Оценено блоков · 2 из 3')).toBeVisible();
  await expect(page.getByText('7.0 / 10')).toBeVisible();
  await expect(page.getByText('400 кг')).toBeVisible();
  await expect(page.getByText('Улучшения →').locator('..')).toContainText('1');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.getByLabel('Год отчёта').selectOption('2023');
  await expect(page.getByText('Нет оценок')).toBeVisible();
  await page.getByLabel('Год отчёта').selectOption('2024');
  await page.getByRole('button', { name: 'Фев · 2' }).click();
  await expect(page).toHaveURL(/month=2024-02/);
});
