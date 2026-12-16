import { test, expect } from '@playwright/test';

test('WOD presets and a running timer survive navigation without changing association', async ({ page }) => {
  await page.route('https://**', (r) => r.abort());
  await page.clock.install();
  const press = (name: string) => page.getByRole('button', { name, exact: true }).click();
  await page.goto('/#/wod/girl-chelsea');
  await press('Открыть таймер · EMOM');
  await expect(page.getByText('30 ×', { exact: true })).toBeVisible();
  await page.goto('/#/wod/girl-cindy');
  await press('Открыть таймер · AMRAP');
  await expect(page.getByText('20 мин', { exact: true })).toBeVisible();
  await page.goto('/#/wod/girl-fran');
  await press('Открыть таймер · For Time');
  await press('Отсчёт 10 секунд перед стартом');
  await press('Старт');
  await page.clock.fastForward(65000);
  await page.goto('/#/wod/girl-cindy');
  await press('Открыть таймер · AMRAP');
  await expect(page.getByText(/Открыт предыдущий замер/)).toBeVisible();
  await expect(page.getByText('Fran · Rx')).toBeVisible();
  await page.reload();
  await press('Финиш');
  await press('Записать тренировку');
  await expect(page.getByText('Fran', { exact: true })).toBeVisible();
  await expect(page.getByLabel('Минуты', { exact: true })).toHaveValue('1');
  await press('Сохранить');
  await expect(page).toHaveURL(/pr-celebration/);
  await page.goto('/#/wod/girl-fran');
  await expect(page.getByText('Все попытки · 1')).toBeVisible();
});

test('discard another draft before timer transfer never mounts a generic workout', async ({ page }) => {
  await page.route('https://**', (r) => r.abort());
  await page.goto('/#/log?wod=girl-cindy');
  await expect(page.getByRole('heading', { name: 'Cindy' })).toBeVisible();
  await expect(page.getByText('Черновик сохранён')).toBeVisible();
  await page.goto('/#/timer');
  await expect(page.getByText('Старт', { exact: true })).toBeVisible();
  await page.goto('/#/log?timerFormat=ForTime&timerSeconds=5&timerMode=fortime&wod=girl-fran&scaling=scaled');
  await expect(page.getByText('Незавершённая запись')).toBeVisible();
  await page.evaluate(() => {
    new MutationObserver(() => {
      if (document.querySelector('h2')?.textContent === 'For Time')
        document.documentElement.dataset.generic = 'yes';
    }).observe(document.body, { subtree: true, childList: true });
  });
  page.once('dialog', (d) => d.accept());
  await page.getByText('Удалить черновик').click();
  await expect(page.getByRole('heading', { name: 'Fran' })).toBeVisible();
  expect(await page.locator('html').getAttribute('data-generic')).toBeNull();
  await expect(page.getByText('Черновик сохранён')).toBeVisible();
  await page.reload();
  await page.getByText('Продолжить запись').click();
  await expect(page.getByRole('heading', { name: 'Fran' })).toBeVisible();
  await expect(page.getByLabel('Секунды', { exact: true })).toHaveValue('05');
  await page.getByRole('button', { name: 'Сохранить', exact: true }).click();
  await expect(page).toHaveURL(/pr-celebration/);
  await page.goto('/#/history');
  await expect(page.getByRole('button', { name: /Fran.*Scaled.*0:05/i })).toBeVisible();
});
