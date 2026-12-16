import { test, expect } from '@playwright/test';

test('repeat an entire session and reuse a named template without copying results', async ({ page }) => {
  await page.route('https://**', (r) => r.abort());
  await page.goto('/#/membership');
  await expect(page.getByText('Посещений для уровня: 0')).toBeVisible();
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve) => {
      const req = indexedDB.open('mel-db');
      req.onsuccess = () => resolve(req.result);
    });
    const tx = db.transaction(['memberships', 'workouts'], 'readwrite');
    const now = new Date().toISOString();
    tx.objectStore('memberships').put({
      id: 'club',
      type: 'limited',
      totalSessions: 10,
      startDate: '2020-01-01',
      expiryDate: '2099-12-31',
      updatedAt: now,
      deleted: false,
      price: 0,
      currency: 'RUB',
    });
    const common = {
      date: '2024-01-01',
      track: 'metcon',
      wodId: null,
      scaling: 'rx',
      format: 'ForTime',
      resultType: 'time',
      result: { timeSeconds: 310 },
      notes: 'Только в оригинале',
      rpe: 9,
      photoId: 'photo',
      deleted: false,
      updatedAt: now,
    };
    for (const [index, entry] of [
      { id: 'root', customName: 'Разминка', membershipId: 'club' },
      {
        id: 'lift',
        customName: 'Присед',
        format: 'Strength',
        resultType: 'weight_reps',
        result: { weightKg: 95, reps: 5 },
        sets: [
          { weightKg: 90, reps: 5 },
          { weightKg: 95, reps: 5 },
        ],
        parentWorkoutId: 'root',
        countsAsTraining: false,
      },
      { id: 'fran', wodId: 'girl-fran', scaling: 'scaled', parentWorkoutId: 'root', countsAsTraining: false },
      { id: 'other', customName: 'Другое занятие', countsAsTraining: false },
      { id: 'gone', customName: 'Удалено', parentWorkoutId: 'root', deleted: true },
    ].entries())
      tx.objectStore('workouts').put({
        ...common,
        ...entry,
        createdAt: new Date(1704067200000 + index).toISOString(),
      });
    await new Promise<void>((resolve) => {
      tx.oncomplete = () => resolve();
    });
    db.close();
  });
  await page.goto('/#/history');
  await page.reload();
  await page.getByPlaceholder('Поиск по названию или заметке').fill('Присед');
  await page.getByRole('button', { name: 'Повторить целиком' }).click();
  await expect(page.locator('article')).toHaveCount(3);
  await expect(page.locator('article').last()).toContainText('Fran');
  await expect(page.locator('article').last()).toContainText('Scaled');
  await expect(page.getByText('В прошлый раз · 95 кг × 5')).toBeVisible();
  await expect(page.getByLabel('Вес подхода 2')).toHaveValue('');
  await expect(page.getByLabel('Секунды').last()).toHaveValue('');
  await page.getByRole('button', { name: 'Сохранить как шаблон' }).click();
  await page.getByLabel('Название шаблона').fill('Моя пятница');
  await page.getByRole('button', { name: 'Сохранить шаблон', exact: true }).click();
  await expect(page.getByText('Моя пятница', { exact: true })).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'Начать тренировку' }).click();
  await page.getByLabel('Секунды').last().fill('42');
  await expect(page.getByText('Черновик сохранён')).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('Секунды').last()).toHaveValue('42');
  await page.getByRole('button', { name: 'Сохранить тренировку' }).click();
  await expect(page).toHaveURL(/#\/$/);
  await expect(page.getByText('Блоков · 3')).toBeVisible();
  await page.goto('/#/history');
  await page.reload();
  const search = page.getByPlaceholder('Поиск по названию или заметке');
  await search.fill('Моя пятница');
  await expect(page.getByRole('button', { name: 'Повторить целиком' })).toHaveCount(3);
  await search.fill('Несуществующий шаблон');
  await expect(page.getByText('Ничего не найдено')).toBeVisible();
  await page.getByText('Сбросить поиск').click();
  await expect(search).toHaveValue('');
  await page.goto('/#/');
  await expect(page.getByText('Моя пятница', { exact: true })).toBeVisible();
  const saved = await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve) => {
      const req = indexedDB.open('mel-db');
      req.onsuccess = () => resolve(req.result);
    });
    const all = await new Promise<import('../../src/types').Workout[]>((resolve) => {
      const req = db.transaction('workouts').objectStore('workouts').getAll();
      req.onsuccess = () => resolve(req.result);
    });
    db.close();
    return all.filter((w) => w.date !== '2024-01-01').sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  });
  expect(saved).toHaveLength(3);
  expect(saved[0].customName).toBe('Разминка');
  expect(saved[1].plannedSets).toBe(2);
  expect(saved[2].result.timeSeconds).toBe(42);
  expect(saved.every((w) => !w.notes && !w.rpe && !w.photoId)).toBe(true);
  expect(
    saved.slice(1).every((w) => w.parentWorkoutId === saved[0].id && !w.membershipId && !w.countsAsTraining),
  ).toBe(true);
  await page.getByRole('button', { name: 'Повторить целиком', exact: true }).click();
  await expect(page.locator('article')).toHaveCount(3);
  await expect(page.getByLabel('Секунды').last()).toHaveValue('');
  await expect(page.getByLabel('Вес подхода 2')).toHaveValue('');
  await page.getByRole('checkbox').uncheck();
  await page.getByLabel('Вес подхода 1').fill('42');
  await page.getByRole('button', { name: 'Сохранить тренировку' }).click();
  await expect(page.getByRole('alert')).toContainText('Заполните все подходы');
  await page.getByLabel('Вес подхода 1').fill('');
  await page.getByRole('button', { name: 'Сохранить тренировку' }).click();
  await expect(page).toHaveURL(/#\/$/);
  await expect(page.getByText('Блоков · 3')).toHaveCount(2);
  await page.goto('/#/membership');
  await expect(page.getByText(/осталось 8/)).toBeVisible();
  await expect(page.getByText('Посещений для уровня: 2')).toBeVisible();
});

test('create, rearrange, rename and delete an independent plan without visits', async ({ page }) => {
  await page.route('https://**', (r) => r.abort());
  await page.setViewportSize({ width: 320, height: 680 });
  await page.goto('/#/templates');
  const click = (name: string) => page.getByRole('button', { name, exact: true }).click();
  await click('Создать шаблон');
  await click('Добавить блок');
  await click('+ Свой комплекс');
  await page.getByLabel('Название блока 1').fill('Сила');
  await page.getByLabel('Формат блока 1').selectOption('Strength');
  await click('Добавить подход');
  await click('Добавить блок');
  await page.getByPlaceholder('Комплекс...').fill('Fran');
  await page.getByRole('button', { name: /Fran/ }).first().click();
  await click('Поднять блок 2');
  await expect(page.locator('article').first()).toContainText('Fran');
  await page.getByLabel('Название шаблона').fill('План');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await click('Сохранить шаблон');
  await click('Изменить');
  await page.getByLabel('Название шаблона').fill('План 2');
  await click('Сохранить шаблон');
  await expect(page.getByText('План 2')).toBeVisible();
  await click('Начать тренировку');
  await expect(page.locator('article').first()).toContainText('Fran');
  await expect(page.getByLabel('Вес подхода 2')).toHaveValue('');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await click('Назад');
  page.once('dialog', (d) => d.accept());
  await click('Удалить');
  await expect(page.getByText('План 2')).toHaveCount(0);
  await page.goto('/#/membership');
  await expect(page.getByText('Посещений для уровня: 0')).toBeVisible();
});
