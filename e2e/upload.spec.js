import path from 'node:path';
import { expect, test } from '@playwright/test';
import { API_DIR } from './api.js';
import { call, shot } from './fixtures.js';

const sample = (n) => path.join(API_DIR, 'test/fixtures', n);
test('an interview screenshot becomes an interview in the calendar, after review', async ({ page }) => {
  await page.goto('/upload');
  await page.getByLabel('Choose documents').setInputFiles(sample('interview.png'));
  await expect(page.getByText('Will be saved to:')).toBeVisible({ timeout: 40_000 });
  await expect(page.getByLabel(/What is this/)).toHaveValue('interview');
  await expect(page.getByLabel(/^Company/)).toHaveValue(/Zenith Technologies/);
  await expect(page.getByLabel('Position')).toHaveValue('React Developer');
  await expect(page.getByLabel(/^Date/)).toHaveValue('2026-12-28');
  await expect(page.getByLabel('Starts')).toHaveValue('11:00');
  await expect(page.getByRole('img', { name: /Uploaded/ })).toBeVisible();
  await shot(page, 'review');
  await page.getByLabel('Interviewer').fill('Hiring panel');
  await page.getByRole('button', { name: 'Confirm and save' }).click();
  await expect(page.getByText(/^Saved: Interview/)).toBeVisible();
  await page.goto('/planner?date=2026-12-28');
  await expect(page.getByText(/Interview: Zenith/).first()).toBeVisible();
  const [i] = await call(page, 'get', '/career/interviews').then((r) => r.filter((x) => x.interviewer === 'Hiring panel'));
  expect(i.startTime).toBe('11:00');
});
test('a receipt becomes one expense, and a second copy is refused', async ({ page }) => {
  await call(page, 'post', '/finance/accounts', { name: 'Upload test', type: 'savings', openingBalance: 500000 });
  const upload = async () => {
    await page.goto('/upload?as=receipt');
    await page.getByLabel('Choose documents').setInputFiles(sample('receipt.png'));
    await expect(page.getByLabel(/^Amount/)).toHaveValue('631.05', { timeout: 40_000 });
    await page.getByLabel(/^Account/).selectOption({ label: 'Upload test' });
  };
  await upload();
  await expect(page.getByLabel(/^Category/).locator('option:checked')).toHaveText('Groceries');
  await page.getByRole('button', { name: 'Confirm and save' }).click();
  await expect(page.getByText(/^Saved: FRESH MART/)).toBeVisible();
  await page.goto('/finance/accounts');
  await expect(page.getByText('₹4,368.95')).toBeVisible();
  await upload();
  await expect(page.getByText(/exact file was already saved/)).toBeVisible();
  await shot(page, 'review-duplicate');
  await page.getByRole('button', { name: 'Confirm and save' }).click();
  await expect(page.getByText(/It was not added again/)).toBeVisible();
  await page.goto('/finance/accounts');
  await expect(page.getByText('₹4,368.95')).toBeVisible();
  await page.goto('/upload');
  await expect(page.getByRole('listitem').filter({ hasText: 'Waiting for you' }).first()).toBeVisible();
  await shot(page, 'upload');
});
test('a PDF can be previewed and rejected', async ({ page }) => {
  await page.goto('/upload');
  await page.getByLabel('Choose documents').setInputFiles(sample('assessment.pdf'));
  await expect(page.getByLabel(/^Company/)).toHaveValue('Nimbus Systems', { timeout: 40_000 });
  await expect(page.locator('iframe[title="assessment.pdf"]')).toBeVisible();
  await page.getByRole('button', { name: 'Reject' }).click();
  await expect(page.getByText('Nothing was saved from this document.', { exact: false })).toBeVisible();
});
