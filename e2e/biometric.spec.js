import { expect, test } from '@playwright/test';
import { OWNER, shot } from './fixtures.js';

/** A simulated phone fingerprint sensor. */
async function sensor(page) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('WebAuthn.enable');
  const { authenticatorId } = await cdp.send('WebAuthn.addVirtualAuthenticator', { options: { protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } });
  return { finger: (isUserVerified) => cdp.send('WebAuthn.setUserVerified', { authenticatorId, isUserVerified }) };
}
const away = (page) => page.evaluate(() => { sessionStorage.setItem('app-lock-seen', String(Date.now() - 6 * 60_000)); document.dispatchEvent(new Event('visibilitychange')); });
test('adds a fingerprint, logs in with it, and locks the app', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 780 });
  const { finger } = await sensor(page);
  await page.goto('/settings');
  await page.getByRole('button', { name: 'Add this device' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Device name').fill('Test phone');
  await dialog.getByLabel('Your password').fill('not the password');
  await dialog.getByRole('button', { name: 'Continue' }).click();
  await expect(dialog.getByText('Password is incorrect')).toBeVisible();
  await dialog.getByLabel('Your password').fill(OWNER.password);
  await dialog.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByText('Test phone')).toBeVisible();
  await expect(page.getByRole('checkbox', { name: /Ask when I open the app/ })).toBeChecked();
  await shot(page, 'biometric-settings');

  // Opening the app again asks first, and shows nothing private until the finger matches.
  await finger(false);
  const reopen = async () => { await page.evaluate(() => { window.addEventListener('pagehide', () => sessionStorage.clear()); document.addEventListener('visibilitychange', () => sessionStorage.clear()); }); await page.goto('/planner'); };
  await reopen();
  await expect(page.getByRole('heading', { name: 'Locked' })).toBeVisible();
  await expect(page.locator('#main')).toHaveCount(0);
  await page.keyboard.press('Escape'); await page.keyboard.press('Escape');
  await expect(page.getByRole('heading', { name: 'Locked' })).toBeVisible();
  await page.getByRole('button', { name: 'Unlock' }).click();
  await expect(page.getByRole('alert')).toBeVisible();
  await shot(page, 'biometric-lock');
  await finger(true);
  await page.getByRole('button', { name: 'Unlock' }).click();
  await expect(page.locator('#main')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Locked' })).toHaveCount(0);

  // After time away it locks on top of an open form, which is still there afterwards.
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await page.getByRole('menuitem').first().click();
  const title = page.getByRole('dialog').getByRole('textbox').first();
  await title.fill('Half typed');
  await finger(false);
  await away(page);
  await expect(page.getByRole('heading', { name: 'Locked' })).toBeVisible();
  await page.keyboard.press('Escape');
  await finger(true);
  await page.getByRole('button', { name: 'Unlock' }).click();
  await expect(page.getByRole('heading', { name: 'Locked' })).toHaveCount(0);
  await expect(title).toHaveValue('Half typed');
  await page.reload();

  // Logging out and back in with only the fingerprint.
  await page.getByRole('button', { name: 'Your account' }).click();
  await page.getByRole('menuitem', { name: 'Log out' }).click();
  await expect(page.getByLabel('Mobile number')).toBeVisible();
  await shot(page, 'biometric-login');
  await page.getByRole('button', { name: 'Use fingerprint or face' }).click();
  await expect(page.locator('#main')).toBeVisible();

  await page.goto('/settings');
  await page.getByRole('button', { name: 'Remove Test phone' }).click();
  await page.getByRole('button', { name: 'Remove', exact: true }).click();
  await expect(page.getByText('Test phone')).toHaveCount(0);
  await reopen();
  await expect(page.locator('#main')).toBeVisible();
});
test('the password opens a locked app, even with a form open', async ({ page }) => {
  await sensor(page);
  await page.goto('/planner');
  await page.getByRole('button', { name: 'Add task' }).first().click();
  await page.getByRole('dialog').getByLabel(/Title/).fill('Half typed');
  await page.evaluate(() => localStorage.setItem('app-lock', '1'));
  await away(page);
  await expect(page.getByRole('heading', { name: 'Locked' })).toBeVisible();
  await page.getByRole('button', { name: 'Log in with password' }).click();
  await page.getByLabel('Mobile number').fill(OWNER.phone);
  await page.getByLabel('Password').fill(OWNER.password);
  await page.getByRole('button', { name: 'Log in', exact: true }).click();
  await expect(page.locator('#main')).toBeVisible();
});
