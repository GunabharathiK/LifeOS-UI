import { expect, test } from '@playwright/test';
import { call, key, shot } from './fixtures.js';

test('income, expense and transfer keep balances right, and a budget alert appears', async ({ page }) => {
  const dialog = page.getByRole('dialog');
  for (const [name, type, opening] of [['Main bank', 'savings', '10000'], ['Wallet', 'cash', '0']]) {
    await page.goto('/finance/accounts?new=1');
    await dialog.getByLabel(/Account name/).fill(name);
    await dialog.getByLabel(/^Type/).selectOption(type);
    await dialog.getByLabel('Opening balance').fill(opening);
    await dialog.getByRole('button', { name: 'Save' }).click();
    await expect(dialog).toBeHidden();
  }
  await page.goto('/finance/budgets');
  await page.getByRole('button', { name: 'Set a budget' }).click();
  await dialog.getByLabel('Total for the month').fill('1000');
  await dialog.getByRole('button', { name: 'Save budget' }).click();
  await expect(dialog).toBeHidden();
  const add = async (type, fill) => {
    await page.getByRole('button', { name: 'Add transaction' }).click();
    await dialog.getByRole('tab', { name: type }).click();
    await fill();
    await dialog.getByRole('button', { name: `Add ${type.toLowerCase()}` }).click();
    await expect(dialog).toBeHidden();
  };
  await add('Income', async () => { await dialog.getByLabel(/^Amount/).fill('50,000'); await dialog.getByLabel(/^Source/).fill('Salary'); await dialog.getByLabel(/^Category/).selectOption({ label: 'Salary' }); await dialog.getByLabel(/Received in/).selectOption({ label: 'Main bank' }); });
  await add('Expense', async () => { await dialog.getByLabel(/^Amount/).fill('850.50'); await dialog.getByLabel(/What was it for/).fill('Groceries'); await dialog.getByLabel(/^Category/).selectOption({ label: 'Groceries' }); await dialog.getByLabel(/Paid from/).selectOption({ label: 'Main bank' }); });
  await add('Transfer', async () => { await dialog.getByLabel(/^Amount/).fill('2000'); await dialog.getByLabel(/^From/).selectOption({ label: 'Main bank' }); await dialog.getByLabel(/^To/).selectOption({ label: 'Wallet' }); });
  await page.goto('/finance/accounts');
  await expect(page.getByText('₹57,149.50')).toBeVisible();
  await expect(page.getByText('₹2,000', { exact: true })).toBeVisible();
  await page.goto('/finance');
  await expect(page.getByText('₹149.50 left')).toBeVisible();
  await expect(page.getByText('₹50,000', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: /Notifications/ }).click();
  await expect(dialog.getByText('Monthly budget is 85% used')).toBeVisible();
  await page.goto('/finance');
  await shot(page, 'finance');
  await page.goto('/finance/reports');
  await expect(page.getByText('Spending by category')).toBeVisible();
  await shot(page, 'finance-reports');
  await call(page, 'get', `/finance/overview?month=${key().slice(0, 7)}`);
});
