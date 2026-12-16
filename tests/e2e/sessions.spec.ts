import { test, expect } from '@playwright/test';

test('one visit per multi-block workout, draft and deletion of first block', async ({ page }) => {
  await page.route('https://**', (r) => r.abort());
  await page.goto('/#/membership');
  await expect(page.getByText('Посещений для уровня: 0')).toBeVisible();
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve) => {
      const req = indexedDB.open('mel-db');
      req.onsuccess = () => resolve(req.result);
    });
    const tx = db.transaction('memberships', 'readwrite');
    tx.objectStore('memberships').put({
      id: 'club',
      type: 'limited',
      totalSessions: 10,
      startDate: '2020-01-01',
      expiryDate: '2099-12-31',
      updatedAt: new Date().toISOString(),
      deleted: false,
      price: 0,
      currency: 'RUB',
    });
    await new Promise<void>((resolve) => {
      tx.oncomplete = () => resolve();
    });
    db.close();
  });
  await page.reload();
  await expect(page.getByText(/осталось 10/)).toBeVisible();
  await page.goto('/#/log');
  await page.getByText('+ Свой комплекс').click();
  await page.locator('[data-workout-name]').fill('Разминка');
  await page.getByRole('button', { name: 'Сохранить', exact: true }).click();
  await expect(page).toHaveURL(/#\/$/);
  await page.getByRole('button', { name: 'Добавить блок' }).click();
  await page.getByText('+ Свой комплекс').click();
  await page.locator('[data-workout-name]').fill('Присед');
  await page.getByLabel('Формат').selectOption('Strength');
  await page.getByRole('textbox', { name: 'Вес кг' }).fill('90');
  await page.getByLabel('Повторения', { exact: true }).fill('5');
  await page.getByRole('button', { name: 'Добавить подход' }).click();
  await page.setViewportSize({ width: 320, height: 680 });
  await page.getByLabel('Вес подхода 2').pressSequentially('95,5');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.getByRole('button', { name: 'Сохранить', exact: true }).click();
  await expect(page.getByText(/Укажите вес и целое/)).toBeVisible();
  await page.getByLabel('Повторы подхода 2').fill('5');
  await expect(page.getByText('Черновик сохранён')).toBeVisible();
  await page.reload();
  await page.getByText('Продолжить запись').click();
  await expect(page.getByLabel('Вес подхода 2')).toHaveValue('95.5');
  await page.getByLabel('Выполнен подход 1').click();
  await expect(page.getByText(/Отдых · 1:/)).toBeVisible();
  await page.getByText('Копировать №1').click();
  await expect(page.getByLabel('Вес подхода 2')).toHaveValue('90');
  await page.getByLabel('Вес подхода 2').fill('95.5');
  await expect(page.getByText('Черновик сохранён')).toBeVisible();
  await page.reload();
  await page.getByText('Продолжить запись').click();
  await expect(page.getByLabel('Выполнен подход 1')).toHaveAttribute('aria-pressed', 'true');
  await page.getByText('Пропустить', { exact: true }).click();
  await page.getByLabel('Отдых между подходами').selectOption('0');
  await page.getByLabel('Выполнен подход 2').click();
  await expect(page.getByText(/Отдых ·/)).toHaveCount(0);
  await expect(page.getByText('Без дополнительного списания')).toBeVisible();
  await page.getByRole('button', { name: 'Сохранить', exact: true }).click();
  await expect(page).toHaveURL(/pr-celebration|#\/$/);
  await page.goto('/#/');
  await expect(page.getByText('Блоков · 2')).toBeVisible();
  await expect(page.getByText(/927.5 кг суммарно/)).toBeVisible();
  await page.getByText('Порядок блоков').click();
  await page.getByLabel('Присед выше').click();
  await expect(page.getByText('1. Присед',{exact:true})).toBeVisible();
  await expect(page.getByLabel('Присед ниже')).toBeEnabled();
  await page.reload();
  await expect(page.getByText('Блоков · 2')).toBeVisible();
  await page.getByRole('button', { name: 'Повторить целиком', exact: true }).click();
  await expect(page).toHaveURL(/#\/session\?from=/);
  await expect(page.getByLabel('Название блока 1', {exact:true})).toHaveValue('Присед');
  await expect(page.getByLabel('Название блока 2', {exact:true})).toHaveValue('Разминка');
  await page.goto('/#/stats');
  await expect(page.getByText('Тренировок', { exact: true }).locator('..')).toContainText('1');
  await page.goto('/#/');
  await page.getByRole('button', { name: 'Повторить комплекс' }).click();
  await expect(page.getByText('В прошлый раз · 95.5 кг × 5')).toBeVisible();
  await expect(page.getByLabel('Вес подхода 2')).toHaveValue('');
  await page.goto('/#/membership');
  await expect(page.getByText(/осталось 9/)).toBeVisible();
  await expect(page.getByText('Посещений для уровня: 1')).toBeVisible();
  await page.goto('/#/history');
  await page.getByText('Разминка', { exact: true }).click();
  page.once('dialog', (d) => d.accept());
  await page.getByRole('button', { name: 'Удалить запись' }).click();
  await expect(page).toHaveURL(/history/);
  await page.goto('/#/membership');
  await expect(page.getByText(/осталось 9/)).toBeVisible();
  await expect(page.getByText('Посещений для уровня: 1')).toBeVisible();
  await page.goto('/#/history');
  await page.getByText('Присед', { exact: true }).click();
  await expect(page.getByLabel('Вес подхода 2')).toHaveValue('95.5');
  page.once('dialog', (d) => d.accept());
  await page.getByRole('button', { name: 'Удалить запись' }).click();
  await expect(page).toHaveURL(/history/);
  await page.goto('/#/membership');
  await expect(page.getByText(/осталось 10/)).toBeVisible();
  await expect(page.getByText('Посещений для уровня: 0')).toBeVisible();
});

test('first strength set, elapsed rest, copy and clean saved results', async ({ page }) => {
  await page.route('https://**', (r) => r.abort());
  await page.clock.install();
  await page.goto('/#/log');
  await page.getByText('+ Свой комплекс').click();
  await page.locator('[data-workout-name]').fill('Жим');
  await page.getByLabel('Формат').selectOption('Strength');
  await page.getByRole('textbox', { name: 'Вес кг' }).fill('80');
  await page.getByLabel('Повторения', { exact: true }).fill('3');
  await page.getByRole('button', { name: /Выполнен · отдых/ }).click();
  await page.clock.fastForward(91000);
  await expect(page.getByText('Отдых завершён')).toBeVisible();
  await page.getByRole('button', { name: 'Добавить подход' }).click();
  await expect(page.getByLabel('Вес подхода 2')).toHaveValue('80');
  await expect(page.getByLabel('Повторы подхода 2')).toHaveValue('3');
  await page.getByRole('button', { name: 'Сохранить', exact: true }).click();
  await expect(page).toHaveURL(/pr-celebration|#\/$/);
  const w = await page.evaluate(
    () =>
      new Promise<import('../../src/types').Workout>((resolve) => {
        const open = indexedDB.open('mel-db');
        open.onsuccess = () => {
          const rows = open.result.transaction('workouts').objectStore('workouts').getAll();
          rows.onsuccess = () => {
            resolve(rows.result[0]);
            open.result.close();
          };
        };
      }),
  );
  expect(w.result).toEqual({ weightKg: 80, reps: 3 });
  expect(w.sets).toEqual([w.result, w.result]);
});
