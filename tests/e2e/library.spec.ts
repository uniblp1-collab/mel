import { test, expect } from '@playwright/test';

test('local WOD picker combines filters and ignores rest time', async ({ page }) => {
  await page.route('https://**', (r) => r.abort());
  await page.setViewportSize({ width: 320, height: 680 });
  await page.goto('/#/benchmarks');
  await page.getByRole('button', { name: 'Подобрать WOD' }).click();
  const select = async (name: string, value: string) => {
    const field = page.getByLabel(name, { exact: true });
    const url = page.url();
    await field.selectOption(value);
    await expect(page).not.toHaveURL(url);
    await expect(field).toHaveValue(value);
  };
  const names = page.locator('article h2');
  await select('Инвентарь', 'Турник');
  await select('Движение', 'Трастеры');
  await expect(names).toContainText(['Fran']);
  await select('Убрать инвентарь', 'Штанга');
  await expect(names).toHaveCount(0);
  await page.getByRole('button', { name: 'Очистить подбор' }).click();
  await expect(page.getByLabel('Движение', { exact: true })).toHaveValue('');
  await select('Лимит, мин', '20');
  await select('Движение', 'Подтягивания');
  await select('Исключить', 'Отжимания в стойке');
  await select('Убрать инвентарь', 'Штанга');
  await expect(names).toHaveText(['Cindy', 'Nicole']);
  await page.reload();
  await expect(names).toHaveText(['Cindy', 'Nicole']);
  await select('Формат', 'EMOM');
  await expect(names).toHaveCount(0);
  await select('Лимит, мин', '30');
  await expect(names).toHaveText(['Chelsea']);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.getByRole('button', { name: 'Случайный WOD из 1' }).click();
  await expect(page).toHaveURL(/wod\/girl-chelsea/);
});
