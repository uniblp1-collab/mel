import { test, expect } from '@playwright/test';

test('timer presets belong to their mode across reload, replacement and deletion', async ({ page }) => {
  await page.route('https://**', (r) => r.abort());
  await page.goto('/#/timer');
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  const click = (name: string) => button(name).click();
  const plus = () => button('+').first().click();
  async function save(replace = false) {
    page.once('dialog', async (prompt) => {
      if (replace) page.once('dialog', (confirmation) => confirmation.accept());
      await prompt.accept('Зал');
    });
    await click('+ Сохранить пресет');
    await expect(button('Зал')).toBeVisible();
  }
  await plus();
  await save();
  await page.reload();
  await expect(button('Зал')).toBeVisible();
  for (const mode of ['EMOM', 'For Time', 'Tabata']) {
    await click(mode);
    await expect(button('Зал')).toHaveCount(0);
  }
  await click('EMOM');
  await plus();
  await save();
  await click('AMRAP');
  await click('Зал');
  await expect(page.getByText('13 мин', { exact: true })).toBeVisible();
  await click('EMOM');
  await expect(page.getByText('65 сек', { exact: true })).toBeVisible();
  await plus();
  await save(true);
  await page.reload();
  await click('Зал');
  await expect(page.getByText('13 мин', { exact: true })).toBeVisible();
  await click('EMOM');
  await click('Зал');
  await expect(page.getByText('70 сек', { exact: true })).toBeVisible();
  await click('Удалить пресет Зал');
  await expect(button('Зал')).toHaveCount(0);
  await page.reload();
  await expect(button('Зал')).toBeVisible();
  await click('EMOM');
  await expect(button('Зал')).toHaveCount(0);
});

test('existing For Time and Tabata presets keep their own controls', async ({ page }) => {
  await page.route('https://**', (r) => r.abort());
  await page.addInitScript(() => {
    const config = {
      prepEnabled: false,
      amrapMin: 17,
      amrapSec: 0,
      emomInterval: 90,
      emomRounds: 6,
      tabWork: 35,
      tabRest: 15,
      tabRounds: 7,
    };
    const presets = [
      { name: 'Интервалы', config: { ...config, mode: 'tabata' } },
      { name: 'Без подготовки', config: { ...config, mode: 'fortime' } },
    ];
    localStorage.setItem('45rep-timer-v1', JSON.stringify({ state: { session: null, presets }, version: 0 }));
  });
  await page.goto('/#/timer');
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  await button('Tabata').click();
  await expect(button('Без подготовки')).toHaveCount(0);
  await button('Интервалы').click();
  await expect(page.getByText('35 сек', { exact: true })).toBeVisible();
  await expect(page.getByText('15 сек', { exact: true })).toBeVisible();
  await expect(page.getByText('7 ×', { exact: true })).toBeVisible();
  await button('Отсчёт 10 секунд перед стартом').click();
  await button('For Time').click();
  await expect(button('Интервалы')).toHaveCount(0);
  await button('Без подготовки').click();
  await expect(button('Отсчёт 10 секунд перед стартом').locator('span').nth(1)).not.toHaveClass(/bg-accent/);
  await button('AMRAP').click();
  await expect(page.getByText('12 мин', { exact: true })).toBeVisible();
});
