import { expect, test } from '@playwright/test';
import { key, shot } from './fixtures.js';

test('an interview shows once in the calendar and opens from there', async ({ page }) => {
  await page.goto('/career?new=1');
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel(/^Company \*|^Company$/).first().fill('Zenith Technologies');
  await dialog.getByLabel(/^Job title/).fill('React Developer');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toBeHidden();
  await shot(page, 'career-board');
  await page.goto('/career/interviews?new=1');
  await dialog.getByLabel('Job application').selectOption({ label: 'Zenith Technologies: React Developer' });
  await dialog.getByLabel(/^Date/).fill(key(3));
  await dialog.getByLabel('Start').fill('11:00');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toBeHidden();
  await page.goto(`/calendar?view=day&date=${key(3)}`);
  const event = page.getByRole('button', { name: /Interview: Zenith/ });
  await expect(event).toHaveCount(1);
  await event.click();
  await expect(page).toHaveURL(/career\/interviews\?open=/);
  await expect(dialog.getByLabel(/^Company/)).toHaveValue('Zenith Technologies');
  await shot(page, 'interview-dialog');
});
