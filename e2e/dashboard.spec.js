import { expect, test } from '@playwright/test';
import { call, key, shot } from './fixtures.js';

test('dashboard shows live data and a reminder reaches the notification center', async ({ page }) => {
  await call(page, 'post', '/tasks', { title: 'Prepare slides', date: key(), checklist: [{ title: 'Outline' }] });
  const soon = new Date(Date.now() + 5.5 * 3600_000 + 60_000).toISOString().slice(11, 16);
  await call(page, 'post', '/tasks', { title: 'Reapply sunscreen', date: key(soon < '00:02' ? 1 : 0), startTime: soon, reminders: [0] });
  await page.goto('/');
  await expect(page.getByRole('checkbox', { name: /Prepare slides/ })).toBeVisible();
  await shot(page, 'dashboard-p3');
  await expect(page.getByRole('button', { name: /Notifications, \d+ unread/ })).toBeVisible({ timeout: 100_000 });
  await page.getByRole('button', { name: /Notifications/ }).click();
  await expect(page.getByRole('dialog').getByText('Reapply sunscreen').first()).toBeVisible();
  await shot(page, 'notifications');
});
test('asks for notification permission and explains a refusal', async ({ page, context }) => {
  await page.goto('/settings');
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await page.reload();
  const enable = page.getByRole('button', { name: 'Turn on notifications' });
  const denied = page.getByText('Notifications are blocked.');
  await expect(enable.or(denied)).toBeVisible();
  await context.grantPermissions(['notifications']);
  expect(await page.evaluate(() => Notification.permission)).toBe('granted');
  await page.reload();
  await expect(enable).toBeVisible();
});
test('offline: the app opens, says so, and refuses to pretend a change was saved', async ({ page, context }) => {
  await page.goto('/planner');
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await page.reload();
  await context.setOffline(true);
  await expect(page.getByText(/You're offline/)).toBeVisible();
  await page.getByRole('button', { name: 'Add task' }).first().click();
  await page.getByRole('dialog').getByLabel(/Title/).fill('Offline task');
  await page.getByRole('dialog').getByRole('button', { name: 'Add task' }).click();
  await expect(page.getByRole('dialog').getByText(/Nothing was saved/)).toBeVisible();
  await page.reload();
  await expect(page.getByText("Can't open your organizer")).toBeVisible({ timeout: 15_000 });
  await context.setOffline(false);
});
