import { test, expect } from '@playwright/test';

for (const [interval, expected] of [
  [15, '0:45'],
  [25, '1:15'],
  [40, '2 мин'],
] as const) {
  test('EMOM journal ' + expected, async ({ page }) => {
    await page.route('https://**', (r) => r.abort());
    await page.clock.install();
    await page.goto('/#/timer');
    const press = (name: string) => page.getByRole('button', { name, exact: true }).click();
    await press('EMOM');
    const minus = page.getByRole('button', { name: '−', exact: true });
    for (let i = 60; i > interval; i -= 5) await minus.first().click();
    for (let i = 10; i > 3; i--) await minus.last().click();
    await press('Отсчёт 10 секунд перед стартом');
    await press('Старт');
    await page.clock.fastForward((interval * 3 + 1) * 1000);
    await press('Записать тренировку');
    await press('Сохранить');
    await expect(page).toHaveURL(/pr-celebration/);
    await page.goto('/#/history');
    await page.reload();
    await expect(page.getByText(expected, { exact: true })).toHaveCount(1);
    await expect(page.getByRole('button', { name: 'Повторить целиком' })).toHaveCount(1);
    await page.getByText(expected, { exact: true }).click();
    await expect(page.getByLabel('Секунды', { exact: true })).toHaveValue(
      String((interval * 3) % 60).padStart(2, '0'),
    );
  });
}
