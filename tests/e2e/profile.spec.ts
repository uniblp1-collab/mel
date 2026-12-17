import { test, expect } from '@playwright/test';

test('daily check-in, mastery, reload and JSON restore', async ({ page }) => {
  await page.route('https://**', (r) => r.abort());
  const press = (name: string) => page.getByRole('button', { name, exact: true }).click();
  await page.setViewportSize({ width: 320, height: 680 });
  await page.goto('/#/athlete');
  await press('Навыки');
  await press('+ Добавить навык');
  await page.getByLabel('Название навыка').fill('Стойка на руках');
  await press('Сохранить навык');
  await press('Освоено');
  await expect(page.getByText('Освоено · 1 из 1')).toBeVisible();
  await press('Восстановление');
  await page.getByLabel('Сон, ч').fill('25');
  await press('Сохранить самочувствие');
  await expect(page.getByText(/Проверьте дату/)).toBeVisible();
  await page.getByLabel('Сон, ч').fill('7,5');
  await press('Усталость 2');
  await press('Восстановление 4');
  await press('Сохранить самочувствие');
  await expect(page.getByText('Самочувствие сохранено')).toBeVisible();
  await page.getByLabel('Сон, ч').fill('8');
  await press('Сохранить самочувствие');
  await expect(page.getByText('8.0 ч')).toBeVisible();
  await expect(page.getByText(/Отметок за 7 дней · 1/)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.goto('/#/export');
  const event = page.waitForEvent('download');
  await press('Экспорт в JSON');
  const buffer = await (await import('node:fs/promises')).readFile(await (await event).path());
  await page.goto('/#/athlete');
  await press('Восстановление');
  page.once('dialog', (d) => d.accept());
  await press('Удалить отметку');
  await expect(page.getByText('Запись удалена')).toBeVisible();
  await press('Навыки');
  page.once('dialog', (d) => d.accept());
  await press('Удалить навык Стойка на руках');
  await expect(page.getByText('Освоено · 0 из 0')).toBeVisible();
  await page.goto('/#/export');
  page.once('dialog', (d) => d.accept());
  await page
    .locator('input[type=file]')
    .setInputFiles({ name: 'qa.json', mimeType: 'application/json', buffer });
  await expect(page.getByText('Импорт завершён успешно.')).toBeVisible();
  await page.reload();
  await page.goto('/#/athlete');
  await press('Навыки');
  await expect(page.getByText('Освоено · 1 из 1')).toBeVisible();
  await press('Восстановление');
  await expect(page.getByLabel('Сон, ч')).toHaveValue('8');
  await expect(page.getByRole('button', { name: 'Восстановление 4', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});

test('progress map separates scaling and reps, annual costs allocate passes across years', async ({
  page,
}) => {
  await page.route('https://**', (r) => r.abort());
  await page.goto('/#/athlete');
  await expect(page.getByText('За этот период записей пока нет.')).toBeVisible();
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve) => {
      const open = indexedDB.open('mel-db');
      open.onsuccess = () => resolve(open.result);
    });
    const tx = db.transaction(['workouts', 'memberships', 'attendances'], 'readwrite');
    const base = {
      date: '2024-01-02',
      deleted: false,
      customName: 'Бег',
      wodId: null,
      track: 'metcon',
      resultType: 'time',
      format: 'ForTime',
      scaling: 'rx',
      notes: '',
      result: { timeSeconds: 80 },
      createdAt: '2024-01-02T00:00:00Z',
      updatedAt: '2024-01-02T00:00:00Z',
    };
    const strength = { format: 'Strength', customName: 'Тяга', resultType: 'weight_reps' };
    for (const entry of [
      { id: 'old', date: '2023-12-30', membershipId: 'pass', result: { timeSeconds: 90 } },
      { id: 'root', membershipId: 'pass' },
      {
        id: 'child',
        parentWorkoutId: 'root',
        countsAsTraining: false,
        ...strength,
        result: { weightKg: 95, reps: 3 },
        sets: [
          { weightKg: 95, reps: 3 },
          { weightKg: 90, reps: 5 },
        ],
      },
      {
        id: 'prior',
        date: '2023-12-15',
        countsAsTraining: false,
        ...strength,
        result: { weightKg: 100, reps: 5 },
      },
      { id: 'scaled', scaling: 'scaled', countsAsTraining: false, result: { timeSeconds: 10 } },
      { id: 'deleted', deleted: true, membershipId: 'pass' },
    ])
      tx.objectStore('workouts').put({ ...base, ...entry });
    tx.objectStore('memberships').put({
      id: 'pass',
      type: 'limited',
      totalSessions: 8,
      startDate: '2023-12-01',
      expiryDate: '2024-01-31',
      price: 2400,
      currency: 'RUB',
      deleted: false,
    });
    tx.objectStore('attendances').put({
      id: 'visit',
      membershipId: 'pass',
      date: '2024-01-05',
      deleted: false,
    });
    tx.objectStore('attendances').put({
      id: 'unknown',
      membershipId: null,
      date: '2024-01-06',
      deleted: false,
    });
    await new Promise<void>((resolve) => {
      tx.oncomplete = () => resolve();
    });
    db.close();
  });
  await page.reload();
  await page.getByLabel('Год отчёта').selectOption('2024');
  await expect(page.getByText('Сильные стороны · 1')).toBeVisible();
  await expect(page.getByText('Зоны роста · 1')).toBeVisible();
  await expect(page.getByText(/1:30 → 1:20/)).toBeVisible();
  await expect(page.getByText(/100 кг × 5 → 90 кг × 5/)).toBeVisible();
  await page.getByRole('button', { name: 'Стоимость', exact: true }).click();
  await expect(page.getByText('800 ₽', { exact: true })).toBeVisible();
  await expect(page.getByText(/По тарифу · 300 ₽/)).toBeVisible();
  await expect(page.getByText('За выбранный год · 2 посещ.')).toBeVisible();
  await expect(page.getByText(/Без данных о цене или абонементе · 1/)).toBeVisible();
});
