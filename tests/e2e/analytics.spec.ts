import { test, expect } from '@playwright/test';

test('analytics day, benchmark and previous calendar year', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('https://**', (r) => r.abort());
  await page.goto('/#/stats');
  await expect(page.getByText('За этот месяц пока пусто')).toBeVisible();
  const year = await page.evaluate(async () => {
    const now = new Date();
    const y = now.getFullYear();
    const prefix = String(now.getMonth() + 1).padStart(2, '0');
    const base = {
      wodId: 'girl-fran',
      format: 'ForTime',
      resultType: 'time',
      scaling: 'rx',
      notes: '',
      result: { timeSeconds: 300 },
      track: 'metcon',
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
      deleted: false,
    };
    const db = await new Promise<IDBDatabase>((resolve) => {
      const open = indexedDB.open('mel-db');
      open.onsuccess = () => resolve(open.result);
    });
    const tx = db.transaction(['workouts', 'attendances'], 'readwrite');
    const date = y + '-' + prefix + '-12';
    const old = y - 1 + '-03-04';
    for (const entry of [
      { id: 'custom', date, wodId: null, customName: 'Силовая тренировка' },
      { id: 'current', date, rpe: 8, notes: 'Без разбивки' },
      { id: 'old', date: old, result: { timeSeconds: 325 } },
      { id: 'other', date: y - 1 + '-10-12', result: { timeSeconds: 310 } },
      { id: 'scaled', date: old, scaling: 'scaled', result: { timeSeconds: 201 } },
      { id: 'deleted', date: old, deleted: true, result: { timeSeconds: 211 } },
      { id: 'wrong', date: old, format: 'RFT', result: { timeSeconds: 221 } },
      {
        id: 'cindy',
        date: y + '-' + prefix + '-21',
        wodId: 'girl-cindy',
        format: 'AMRAP',
        resultType: 'rounds_reps',
        result: { rounds: 9, reps: 7 },
      },
      {
        id: 'cindyOld',
        date: old,
        wodId: 'girl-cindy',
        format: 'AMRAP',
        resultType: 'rounds_reps',
        result: { rounds: 9, reps: 4 },
      },
      {
        id: 'cindyEarlier',
        date: old,
        wodId: 'girl-cindy',
        format: 'AMRAP',
        resultType: 'rounds_reps',
        result: { rounds: 8, reps: 12 },
      },
      { id: 'empty', date: old, result: {} },
    ])
      tx.objectStore('workouts').put({ ...base, ...entry });
    tx.objectStore('attendances').put({
      id: 'visit',
      date: y + '-' + prefix + '-15',
      note: 'Зал',
      deleted: false,
    });
    await new Promise<void>((resolve) => {
      tx.oncomplete = () => resolve();
    });
    db.close();
    return y;
  });
  await page.reload();
  const day = page.getByRole('button', { name: /12 .*Fran/ });
  await expect(day).toContainText('Fran');
  await expect(day).toContainText('+1');
  await day.click();
  const details = page.getByRole('dialog');
  await expect(details).toContainText('Силовая тренировка');
  await expect(details).toContainText('Без разбивки');
  await expect(details).toContainText('RPE 8');
  await expect(details).toContainText('5:25');
  await expect(details).toContainText('5:10');
  await expect(details).toContainText('Быстрее на 0:25');
  await expect(details).not.toContainText(/3:21|3:31|3:41/);
  await details.getByRole('button', { name: /5:25/ }).click();
  await expect(page.getByLabel('Секунды')).toHaveValue('25');
  await page.goBack();
  await expect(details).toBeVisible();
  await details.getByText('Все попытки').click();
  await expect(page).toHaveURL(/wod\/girl-fran/);
  await expect(
    page.getByRole('button', { name: new RegExp('Fran.*' + (year - 1) + '.*5:25') }),
  ).toBeVisible();
  await expect(page.locator('.recharts-line-dot')).toHaveCount(3);
  await page.goBack();
  await details.getByLabel('Закрыть день').click();
  await page.getByRole('button', { name: /15 .*без WOD/ }).click();
  await expect(details).toContainText('Зал');
  await page.keyboard.press('Escape');
  await expect(details).toHaveCount(0);
  await page.goto('/#/settings');
  await page.getByText('Тёмная', { exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.goto('/#/stats');
  await page.setViewportSize({ width: 844, height: 390 });
  await page.getByRole('button', { name: /21 .*Cindy/ }).click();
  await expect(details).toContainText('+3 повт.');
  await expect(details).toContainText('+1 раунд. и −5 повт.');
  await page.reload();
  await expect(details).toContainText('9+4');
  await page.setViewportSize({ width: 320, height: 650 });
  expect(await details.evaluate((d) => d.scrollWidth <= d.clientWidth)).toBe(true);
  await details.getByLabel('Закрыть день').click();
  await page.getByLabel('Год', { exact: true }).selectOption(String(year - 1));
  await expect(page.getByLabel('Год', { exact: true })).toHaveValue(String(year - 1));
  await page.getByRole('button', { name: /Бенчмарки/ }).click();
  await expect(page.getByLabel('Год сравнения')).toHaveValue(String(year - 1));
  await page.getByLabel('Год сравнения').selectOption(String(year));
  await page.getByLabel('Найти комплекс').fill('fraN');
  await page.getByLabel('Категория').selectOption('girls');
  await page.getByLabel('История выполнения').selectOption('due');
  await expect(page.getByText('Сбросить фильтры')).toBeVisible();
  await page.getByLabel('История выполнения').selectOption('no-rx');
  await expect(page.getByText('Сбросить фильтры')).toBeVisible();
  await page.getByLabel('История выполнения').selectOption('done');
  const main = page.getByRole('button', { name: /Rx · For Time/ });
  await expect(main).toContainText('5:10');
  await expect(main).toContainText('Быстрее на 0:10');
  await expect(main).not.toContainText('3:21');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await main.click();
  await expect(page.getByRole('button', { name: /Личный рекорд/ })).toContainText('5:00');
  await expect(page.locator('.recharts-line-dot')).toHaveCount(3);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.getByRole('button', { name: 'Scaled · For Time', exact: true }).click();
  await expect(page.getByRole('button', { name: /Личный рекорд/ })).toContainText('3:21');
  await expect(page.getByLabel('Динамика результатов')).toHaveCount(0);
  await page.reload();
  await page.getByRole('button', { name: /Повторить · Scaled/ }).click();
  await expect(page.getByText(/В прошлый раз/)).toContainText('3:21');
  await expect(page.getByLabel('Минуты')).toHaveValue('');
  await expect(page.getByLabel('Секунды')).toHaveValue('');
  await page.getByText('Rx', { exact: true }).click();
  await expect(page.getByText(/В прошлый раз/)).not.toContainText('3:21');
  expect(errors).toEqual([]);
});

test('editing or removing an older result recalculates later personal records', async ({ page }) => {
  await page.route('https://**', (r) => r.abort());
  for (const seconds of ['40', '45']) {
    await page.goto('/#/log?wod=girl-fran');
    await expect(page.locator('h2')).toContainText('Fran');
    await page.getByLabel('Секунды').fill(seconds);
    await page.getByRole('button', { name: 'Сохранить', exact: true }).click();
    await expect(page).toHaveURL(seconds === '40' ? /pr-celebration/ : /#\/$/);
  }
  const history = async () => {
    await page.goto('/#/wod/girl-fran');
    await expect(page.getByText('Все попытки · 2')).toBeVisible();
  };
  await history();
  const card = page.getByRole('button', { name: /Fran.*0:45/ });
  await expect(card).not.toContainText('Рекорд');
  await page.getByRole('button', { name: /Fran.*0:40/ }).click();
  await page.getByLabel('Секунды').fill('50');
  await page.getByRole('button', { name: 'Сохранить', exact: true }).click();
  await expect(page).toHaveURL(/#\/$/);
  await history();
  await expect(card).toContainText('Рекорд · −0:05');
  await page.getByRole('button', { name: /Fran.*0:50/ }).click();
  page.once('dialog', (d) => d.accept());
  await page.getByRole('button', { name: 'Удалить запись' }).click();
  await expect(page).toHaveURL(/history/);
  await page.goto('/#/wod/girl-fran');
  await expect(card).toContainText('Первый результат');
  await expect(page.getByText('Все попытки · 1')).toBeVisible();
});
