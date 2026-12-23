import fs from 'node:fs';
import { expect, test } from '@playwright/test';
import { call, key, shot } from './fixtures.js';

test('meal plan fills the grocery list, and a purchase becomes one expense', async ({ page }) => {
  const dialog = page.getByRole('dialog');
  await call(page, 'post', '/finance/accounts', { name: 'Shopping test', type: 'cash', openingBalance: 100000 });
  const recipe = await call(page, 'post', '/food/recipes', { name: 'Lemon rice', servings: 2, ingredients: [{ name: 'Basmati', quantity: 300, unit: 'g' }] });
  await call(page, 'post', '/food/meals', { date: key(), meal: 'lunch', recipeId: recipe.id, servings: 2 });
  await page.goto('/food/grocery');
  await page.getByRole('button', { name: 'Add to shopping list' }).click();
  await expect(page.getByText(/added to your grocery list/)).toBeVisible();
  await page.goto('/shopping');
  await page.getByLabel('Quick add').fill('Olive oil');
  await page.getByRole('button', { name: 'Add', exact: true }).last().click();
  await expect(page.getByRole('checkbox', { name: 'Olive oil, bought' })).toBeVisible();
  await page.getByRole('checkbox', { name: 'Basmati, bought' }).click();
  await dialog.getByLabel('Price paid').fill('120');
  await dialog.getByRole('switch').click();
  await dialog.getByLabel(/Paid from/).selectOption({ label: 'Shopping test' });
  await dialog.getByRole('button', { name: 'Mark as bought' }).click();
  await expect(dialog).toBeHidden();
  await page.getByText(/^Bought \(/).click();
  await expect(page.getByRole('link', { name: 'Expense', exact: true })).toBeVisible();
  await shot(page, 'shopping');
  await page.goto('/finance/accounts');
  await expect(page.getByText('₹880', { exact: true })).toBeVisible();
});
test('reports show real figures and export them', async ({ page }) => {
  const t = await call(page, 'post', '/tasks', { title: 'Report me', date: key(), category: 'Work' });
  await call(page, 'put', `/tasks/${t.taskId}/status`, { date: key(), status: 'completed' });
  await page.goto('/reports');
  await expect(page.getByText('Completion rate')).toBeVisible();
  await shot(page, 'reports');
  const download = page.waitForEvent('download');
  await page.getByRole('link', { name: 'Export CSV' }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/^tasks-.*\.csv$/);
  expect(fs.readFileSync(await file.path(), 'utf8')).toContain('Date,Tasks,Completed');
  for (const name of ['Habits', 'Career', 'Food', 'Money']) { await page.getByRole('tab', { name }).click(); await expect(page.getByRole('alert')).toHaveCount(0); }
  await expect(page.getByText('Savings rate')).toBeVisible();
});
