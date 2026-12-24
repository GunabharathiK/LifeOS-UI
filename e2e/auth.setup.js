import { expect, test } from '@playwright/test';
import { OWNER, shot } from './fixtures.js';

test('create the owner account through the form', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Set up your organizer' })).toBeVisible();
  await page.getByLabel('Your name').fill(OWNER.name);
  await page.getByLabel('Mobile number').fill(OWNER.phone);
  await page.getByLabel('Password').fill('short');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.locator('p[role=alert]')).toHaveText('Use at least 10 characters');
  await shot(page, 'register');
  await page.getByLabel('Password').fill(OWNER.password);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('heading', { level: 1 })).not.toHaveText('Set up your organizer');
  await page.context().storageState({ path: 'test-results/.auth.json' });
});
