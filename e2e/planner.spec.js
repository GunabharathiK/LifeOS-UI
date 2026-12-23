import { expect, test } from '@playwright/test';
import { key, shot } from './fixtures.js';

test('create a task, complete it, and see it in the calendar', async ({ page }) => {
  await page.goto('/planner');
  await page.getByRole('button', { name: 'Add task' }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel(/Title/).fill('Water the plants');
  await dialog.getByLabel('Start').fill('07:30');
  await shot(page, 'task-dialog');
  await dialog.getByRole('button', { name: 'Add task' }).click();
  await expect(dialog).toBeHidden();
  const box = page.getByRole('checkbox', { name: /Water the plants/ });
  await box.click();
  await expect(box).toHaveAttribute('aria-checked', 'true');
  await shot(page, 'planner');
  await page.goto(`/calendar?view=day&date=${key()}`);
  await expect(page.getByRole('button', { name: /Water the plants/ })).toHaveCount(1);
  await page.goto('/calendar');
  await shot(page, 'calendar');
});
