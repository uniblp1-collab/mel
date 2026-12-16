import { test, expect } from '@playwright/test';

test('strength progress separates facts, estimates, volume and scaling', async ({ page }) => {
  await page.route('https://**', (r) => r.abort());
  await page.goto('/#/stats');
  await page.getByText('Силовой прогресс').click();
  await expect(page.getByText(/Для первого графика/)).toBeVisible();
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve) => {
      const req = indexedDB.open('mel-db');
      req.onsuccess = () => resolve(req.result);
    });
    const tx = db.transaction('workouts', 'readwrite');
    const base = {
      format: 'Strength',
      resultType: 'weight_reps',
      wodId: null,
      customName: 'Присед',
      scaling: 'rx',
      deleted: false,
      notes: '',
      track: 'strength',
      result: { weightKg: 100, reps: 5 },
    };
    for (const [i, row] of [
      { result: { weightKg: 90, reps: 5 } },
      { sets: [{ weightKg: 80, reps: 3 }, base.result] },
      { result: { weightKg: 130, reps: 1 } },
      { scaling: 'scaled', result: { weightKg: 160, reps: 5 } },
      { deleted: true, result: { weightKg: 180, reps: 5 } },
      { plannedSets: 4, result: {} },
    ].entries()) {
      const date = '2025-01-0' + (i + 1);
      const stamp = date + 'T12:00:00Z';
      tx.objectStore('workouts').put({
        ...base,
        id: 's' + i,
        date,
        createdAt: stamp,
        updatedAt: stamp,
        ...row,
      });
    }
    await new Promise<void>((resolve) => {
      tx.oncomplete = () => resolve();
    });
    db.close();
  });
  await page.reload();
  await page.getByLabel('Упражнение').selectOption({ label: 'Присед · Rx' });
  const press = async (name: string) => page.getByRole('button', { name, exact: true }).click();
  await expect(page.getByText('Лучший · 130 кг')).toBeVisible();
  await press('Оценка');
  await expect(page.getByText('Лучший · 116,7 кг')).toBeVisible();
  await press('Факт');
  await press('5ПМ');
  await expect(page.getByText('Лучший · 100 кг')).toBeVisible();
  await expect(page.getByText('Новый рекорд · 5ПМ')).toHaveCount(1);
  await press('10ПМ');
  await expect(page.getByText(/Нет данных для 10ПМ/)).toBeVisible();
  await press('Тоннаж');
  await expect(page.getByText('Лучший · 740 кг')).toBeVisible();
  await page.getByText(/Рабочие веса/).click();
  await expect(page.getByText('65 кг', { exact: true })).toBeVisible();
  await page.setViewportSize({ width: 320, height: 680 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.getByText('740 кг →').click();
  await expect(page.getByLabel('Вес подхода 2')).toHaveValue('100');
});
