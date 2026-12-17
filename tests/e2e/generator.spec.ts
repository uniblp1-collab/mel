import { test, expect } from '@playwright/test';
test.beforeEach(async ({ page }) => {
  await page.route('https://**', (r) => r.abort());
  await page.setViewportSize({ width: 320, height: 680 });
});
test('equipment, required exercise, exclusions and generated log', async ({ page }) => {
  await page.goto('/#/movements');
  await page.getByLabel('Оборудование').selectOption('Гиря');
  await page.locator('summary').filter({ hasText: 'Мах гирей' }).click();
  await page.getByText('Собрать тренировку с движением →').click();
  await page.getByLabel('Исключить движение').selectOption('burpee');
  await page.getByLabel('Режим генератора').selectOption('EMOM');
  await page.getByText('Собрать тренировку', { exact: true }).click();
  await expect(page.getByLabel('Движение 1', { exact: true })).toHaveValue('kettlebell-swing');
  await expect(page.locator('select[aria-label="Движение 2"] option[value="burpee"]')).toHaveCount(0);
  await page.getByText('50%', { exact: true }).click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.getByText('Перенести в журнал').click();
  await expect(page.locator('textarea')).toHaveValue(/Мах гирей × 5 повт/);
  await expect(page.locator('[data-workout-name]')).toHaveValue(/EMOM · 12 мин/);
});
test('scale Fran, swap a station and save separately', async ({ page }) => {
  await page.goto('/#/wod/girl-fran');
  await page.getByText(/Масштабировать и заменить/).click();
  await page.getByText('50%', { exact: true }).click();
  await page.getByLabel('Движение 2', { exact: true }).selectOption('push-up');
  await page.getByText('Перенести в журнал').click();
  await expect(page.locator('textarea')).toHaveValue(/Отжимание × 11–8–5/);
  await page.getByLabel('Минуты').fill('4');
  await page.getByRole('button', { name: 'Сохранить', exact: true }).click();
  await expect(page).not.toHaveURL(/#\/log/);
  await expect
    .poll(() =>
      page.evaluate(async () => {
        const db = await new Promise<IDBDatabase>((resolve) => {
          const r = indexedDB.open('mel-db');
          r.onsuccess = () => resolve(r.result);
        });
        const rows = await new Promise<any[]>((resolve) => {
          const q = db.transaction('workouts').objectStore('workouts').getAll();
          q.onsuccess = () => resolve(q.result);
        });
        db.close();
        return rows.map((w) => [w.scaling, w.wodId, w.movements?.[1].movementId]);
      }),
    )
    .toEqual([['scaled', null, 'mv-push-up']]);
});
test('recent weaker attempt does not reset record age', async ({ page }) => {
  await page.goto('/#/benchmarks');
  await expect(page.getByRole('heading', { name: 'Fran' })).toBeVisible();
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve) => {
      const r = indexedDB.open('mel-db');
      r.onsuccess = () => resolve(r.result);
    });
    const tx = db.transaction('workouts', 'readwrite');
    for (const [id, date, time] of [
      ['old', '2020-01-01', 120],
      ['new', new Date(Date.now() - 86400000).toISOString().slice(0, 10), 140],
    ]) {
      tx.objectStore('workouts').put({
        id,
        date,
        createdAt: date,
        wodId: 'girl-fran',
        format: 'ForTime',
        resultType: 'time',
        scaling: 'rx',
        result: { timeSeconds: time },
        deleted: false,
      });
    }
    await new Promise<void>((resolve) => {
      tx.oncomplete = () => resolve();
    });
    db.close();
  });
  await page.reload();
  await page.getByLabel('История выполнения').selectOption('stale');
  await expect(page.getByText(/2:00 · без улучшения/)).toBeVisible();
  await page.getByLabel('История выполнения').selectOption('due');
  await expect(page.locator('article')).toHaveCount(0);
  await page.goto('/#/records');
  await page.getByText('Без улучшения 90+ дней · 1').click();
  await expect(page.getByText('2:00', { exact: true })).toBeVisible();
});

for (const quick of [false, true]) {
  test(
    'GEN-01 required station follows ' + (quick ? 'quick' : 'manual') + ' replacement',
    async ({ page }) => {
      const start = quick ? 'push-up' : 'kettlebell-swing';
      await page.goto('./#/generator?move=' + start);
      const focus = page.getByLabel('Включить движение');
      const station = (n: number) => page.getByLabel('Движение ' + n, { exact: true });
      await page.getByLabel('Исключить движение').selectOption('burpee');
      if (!quick) await page.getByLabel('Режим генератора').selectOption('EMOM');
      await page.getByText('Собрать тренировку', { exact: true }).click();
      await expect(station(1)).toHaveValue(start);
      const manual = await station(1).evaluate(
        (s) =>
          Array.from((s as HTMLSelectElement).options).find((o) =>
            ['air-squat', 'sit-up', 'push-up'].includes(o.value),
          )!.value,
      );
      if (quick) await page.getByText('Замена → Отжимание с колен', { exact: true }).click();
      else {
        await page.getByText('50%', { exact: true }).click();
        await station(1).selectOption(manual);
      }
      const replacement = quick ? 'knee-push' : manual;
      await expect(focus).toHaveValue(replacement);
      const other = await station(2).evaluate(
        (s) => Array.from((s as HTMLSelectElement).options).find((o) => !o.selected)!.value,
      );
      await station(2).selectOption(other);
      await expect(focus).toHaveValue(replacement);
      await expect(station(2).locator('option[value="burpee"]')).toHaveCount(0);
      const expected = await station(1).locator('option:checked').innerText();
      await page.getByText('Перенести в журнал').click();
      await expect(page.locator('textarea')).toHaveValue(new RegExp(expected + ' ×'));
      await expect(page.locator('[data-workout-name]')).toHaveValue(new RegExp(expected));
    },
  );
}
