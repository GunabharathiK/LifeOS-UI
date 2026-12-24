import { expect, test } from '@playwright/test';
import { shot } from './fixtures.js';

test('offers reminders on a phone at the first visit', async ({ page, context }) => {
  await context.grantPermissions(['notifications']);
  await page.setViewportSize({ width: 375, height: 780 });
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Turn on reminders' })).toBeVisible({ timeout: 20_000 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  await shot(page, 'reminders-phone');
  await page.getByRole('button', { name: 'Not now' }).click();
  await page.reload();
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await expect(page.getByRole('button', { name: 'Turn on reminders' })).toBeHidden();
});
test('shows a pushed reminder while the app is closed', async ({ page, context, baseURL }) => {
  await context.grantPermissions(['notifications']);
  await page.goto('/');
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  const other = await context.newPage(); // a blank tab, so no page of the app stays open
  const cdp = await context.newCDPSession(other);
  const found = new Promise((r) => { cdp.on('ServiceWorker.workerRegistrationUpdated', ({ registrations }) => { const reg = registrations.find((x) => x.scopeURL.startsWith(baseURL)); if (reg) r(reg.registrationId); }); });
  await cdp.send('ServiceWorker.enable');
  const registrationId = await found;
  await page.close();
  expect(context.pages().map((p) => p.url())).toEqual(['about:blank']);
  await cdp.send('ServiceWorker.deliverPushMessage', { origin: baseURL, registrationId, data: JSON.stringify({ id: 'n1', title: 'Drink water', body: 'Today at 9:00 am', link: '/planner', canComplete: true }) });
  await other.waitForTimeout(1500);
  await other.goto('/settings');
  const shown = await other.evaluate(async () => (await (await navigator.serviceWorker.ready).getNotifications()).map((n) => [n.title, n.body, n.actions.map((a) => a.title)]));
  expect(shown).toEqual([['Drink water', 'Today at 9:00 am', ['Done', 'Snooze 10 min']]]);
});
