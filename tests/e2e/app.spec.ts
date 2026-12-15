import { test, expect, type Page } from '@playwright/test';

const go = (p: Page, path: string) => p.goto('/#/' + path);
const click = (p: Page, name: string) => p.getByRole('button', { name, exact: true }).click();
const errors = new WeakMap<Page, string[]>();
test.beforeEach(async ({ page }) => {
  errors.set(page, []);
  page.on('pageerror', e => errors.get(page)!.push(e.message));
  await page.route('https://**', route => route.abort());
});
test.afterEach(({ page }) => { expect(errors.get(page)).toEqual([]); });

async function custom(page: Page, name: string) {
  await go(page, 'log');
  await click(page, '+ Свой комплекс');
  await page.locator('[data-workout-name]').fill(name);
}

test('static screens, WOD, themes, mobile layout', async ({ page }) => {
  for (const [label, theme, width, height] of [['Светлая','light',390,844],['Тёмная','dark',844,390]] as const) {
    await page.setViewportSize({width,height});
    await go(page, 'settings');
    await click(page, label);
    await expect(page.locator('html')).toHaveAttribute('data-theme',theme);
    for (const path of ['', 'history','records','stats','log','wod/girl-fran','calculator','timer','membership','reminders','calendar','movements','bodyweight','settings','export','search']) {
      await go(page, path);
      await page.reload();
      await expect(page.locator('#root button').first(), path).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(width);
      if (['stats','calendar'].includes(path)) {
        await click(page,'Предыдущий месяц');
        await click(page,'Следующий месяц');
      }
    }
    await expect(page.getByLabel('Закрыть поиск')).toBeVisible();
  }
  await go(page,'wod/girl-fran');
  await click(page,'Записать первый результат');
  await expect(page.locator('h2')).toContainText('Fran');
});

test('custom result, search, PR, edit and delete', async ({page}) => {
  await custom(page,'');
  await click(page,'Сохранить');
  await expect(page.getByText(/Укажите название комплекса/)).toBeVisible();
  await page.locator('[data-workout-name]').fill('QA Fran');
  await page.getByLabel('Минуты').fill('1');
  await page.getByLabel('Секунды').fill('75');
  await click(page,'Сохранить');
  await expect(page).toHaveURL(/pr-celebration/);
  await expect(page.getByText('2:15')).toBeVisible();
  await page.reload();
  await expect(page.getByText('QA Fran')).toBeVisible();
  await go(page,'calendar');
  await expect(page.getByText('QA Fran')).toBeVisible();
  await go(page,'stats');
  await expect(page.getByText('Рекордов').locator('..')).toContainText('1');
  await go(page,'search');
  await page.getByLabel(/Поиск по/).fill('QA Fran');
  await expect(page.getByText('QA Fran')).toBeVisible();
  await go(page,'records');
  await page.getByText('QA Fran').click();
  await expect(page).toHaveURL(/entry/);
  await page.getByLabel('Секунды').fill('14');
  await click(page,'Сохранить');
  await expect(page).toHaveURL(/#\/$/);
  await go(page,'history');
  await page.getByText('2:14',{exact:false}).first().click();
  page.once('dialog',d=>d.accept());
  await click(page,'Удалить запись');
  await expect(page).toHaveURL(/history/);
  await page.reload();
  await expect(page.getByText('QA Fran')).toHaveCount(0);
});

for (const format of ['ForTime','AMRAP','EMOM','RFT','Chipper','Strength','Other']) {
  test('save '+format,async ({page})=>{
    await custom(page,'QA '+format);
    await page.locator('select').first().selectOption(format);
    await page.locator('input[inputmode=numeric],input[inputmode=decimal]').first().fill('4');
    await click(page,'Сохранить');
    await expect(page).toHaveURL(/pr-celebration/);
    await go(page,'history');
    await page.getByText('QA '+format).click();
    await expect(page.locator('select').first()).toHaveValue(format);
  });
}

test('new profile and attendance',async ({page})=>{
  await go(page,'membership');
  await expect(page.getByText('0 до 45REP · 0 в 45REP',{exact:true})).toBeVisible();
  await click(page,'Отметить посещение без WOD');
  await expect(page.getByText('Посещений для уровня: 1')).toBeVisible();
  await go(page,'');
  await expect(page.getByText('Посещение зала · без WOD')).toBeVisible();
  await expect(page.getByText('1 / 3')).toBeVisible();
});

