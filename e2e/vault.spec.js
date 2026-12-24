import fs from 'node:fs';
import { expect, test } from '@playwright/test';
import { apiRequire } from './api.js';
import { headers, OWNER, shot } from './fixtures.js';

const { MongoClient } = apiRequire('mongoose').mongo;
test.describe.configure({ mode: 'serial' });

// Made-up values. Each is unusual enough to be searched for in requests, storage and the database.
const MASTER = 'violet kettle harbour sixty-two';
const NEXT = 'marble lantern orchard ninety-one';
const S = { site: 'Quillmark Portal', user: 'asha.quill', email: 'quill@example.com', password: 'Zx9!plover-Tundra', bank: 'Kestrel Bank', holder: 'Asha Kestrel', account: '908172635401', pin: '739154', note: 'Saffron backup codes', body: 'tamarind-1142', ssid: 'HeronNest-5G', wifi: 'brisk-walnut-88', other: 'Locker at gym', value: 'gondola-3391', field: 'periwinkle-7' };
const secrets = [MASTER, NEXT, ...Object.values(S)];
let recoveryKey; let backupFile;
const traffic = []; const logs = [];

const dialog = (page) => page.getByRole('dialog');
const locked = (page) => expect(page.getByRole('heading', { name: 'Vault locked' })).toBeVisible();
async function unlock(page, path = '/vault', password = MASTER) {
  await page.goto(path); await locked(page);
  await page.getByLabel(/Master password/).fill(password);
  await page.getByRole('button', { name: 'Unlock vault' }).click();
  await expect(page.getByRole('button', { name: 'Lock vault', exact: true })).toBeVisible({ timeout: 20_000 });
}
const save = async (page) => { await dialog(page).getByRole('button', { name: 'Save', exact: true }).click(); await expect(dialog(page)).toBeHidden({ timeout: 20_000 }); };
async function database(fn) {
  const client = await MongoClient.connect(fs.readFileSync('test-results/.mongo-uri', 'utf8'));
  try { return await fn(client.db()); } finally { await client.close(); }
}
/** Every document of every collection, as text. */
const dump = () => database(async (db) => JSON.stringify(await Promise.all((await db.collections()).map(async (c) => [c.collectionName, await c.find().toArray()]))));

test.beforeEach(({ page }) => {
  page.on('request', (r) => traffic.push(`${r.method()} ${r.url()} ${JSON.stringify(r.headers())} ${r.postData() ?? ''}`));
  page.on('console', (m) => logs.push(m.text())); page.on('pageerror', (e) => logs.push(`pageerror ${e.message}`));
});

test('set-up refuses weak master passwords, then shows a recovery key once', async ({ page }) => {
  await page.goto('/vault');
  await expect(page.getByRole('heading', { name: 'Set up your vault' })).toBeVisible();
  await page.getByLabel(/New master password/).fill('password1234'); await page.getByLabel(/Type it again/).fill('password12345');
  await page.getByRole('button', { name: 'Create vault' }).click();
  await expect(page.getByText(/too easy to guess/)).toBeVisible(); await expect(page.getByText('The two passwords are different')).toBeVisible(); await expect(page.getByText('Please confirm this')).toBeVisible();
  await page.getByLabel(/New master password/).fill(MASTER); await page.getByLabel(/Type it again/).fill(MASTER);
  await page.getByRole('switch', { name: /nobody can reset/ }).click(); await shot(page, 'vault-setup');
  await page.getByRole('button', { name: 'Create vault' }).click();
  await expect(page.getByRole('heading', { name: 'Save your recovery key' })).toBeVisible({ timeout: 20_000 });
  recoveryKey = await page.getByLabel('Recovery key').innerText(); secrets.push(recoveryKey, recoveryKey.replaceAll('-', ''));
  await page.getByRole('button', { name: 'I have saved it' }).click();
  await expect(page.getByText(/^Unlocked/)).toBeVisible();
});
test('saves every kind of record', async ({ page }) => {
  await unlock(page, '/vault/passwords');
  const d = dialog(page);
  await page.getByRole('button', { name: 'Add password' }).first().click();
  await d.getByLabel(/^Website or app name/).fill(S.site); await d.getByLabel('Website address').fill('javascript:alert(1)'); await d.getByLabel('Username').fill(S.user); await d.getByLabel('Email').fill(S.email);
  await d.getByLabel(/^Password/).first().fill(S.password); await d.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(d.getByText(/starting with http/)).toBeVisible(); await d.getByLabel('Website address').fill('https://example.com/login'); await save(page);
  await page.getByRole('button', { name: 'Add password' }).first().click();
  await d.getByLabel(/^Website or app name/).fill('Second site'); await d.getByRole('button', { name: 'Generate a password' }).click();
  const made = await d.getByLabel('Generated password', { exact: true }).innerText(); expect(made).toHaveLength(20); secrets.push(made);
  await d.getByRole('button', { name: 'Use this password' }).click(); await expect(d.getByLabel(/^Password/).first()).toHaveValue(made); await save(page);

  await page.getByRole('link', { name: 'Bank details' }).first().click();
  await expect(page.getByText(/Saving an ATM PIN digitally is a risk/)).toBeVisible();
  await page.getByRole('button', { name: 'Add bank account' }).first().click();
  await d.getByLabel(/^Bank name/).fill(S.bank); await d.getByLabel(/^Account type/).selectOption('Savings'); await d.getByLabel(/^Account holder/).fill(S.holder); await d.getByLabel(/^Account number/).fill(S.account);
  await d.getByLabel('IFSC code').fill('bad'); await d.getByLabel('ATM PIN').fill(S.pin);
  await expect(d.getByLabel(/^Master password/)).toBeVisible(); await d.getByLabel(/^Master password/).fill('wrong one here');
  await d.getByRole('button', { name: 'Save', exact: true }).click(); await expect(d.getByText(/looks like ABCD0123456/)).toBeVisible();
  await d.getByLabel('IFSC code').fill('kest0123456'); await d.getByRole('button', { name: 'Save', exact: true }).click(); await expect(d.getByText('Master password is incorrect')).toBeVisible({ timeout: 20_000 });
  await d.getByLabel(/^Master password/).fill(MASTER); await shot(page, 'vault-bank-form'); await save(page);

  await page.getByRole('link', { name: 'Private notes' }).first().click(); await page.getByRole('button', { name: 'Add private note' }).first().click();
  await d.getByLabel(/^Title/).fill(S.note); await d.getByLabel(/^Note category/).selectOption('Recovery Information'); await d.getByRole('textbox', { name: /^Note \*?$|^Note$/ }).fill(`# Codes\n- **${S.body}**`); await d.getByLabel('Tags').fill('codes, home'); await save(page);
  await page.getByRole('link', { name: 'Wi-Fi & networks' }).first().click(); await page.getByRole('button', { name: 'Add network' }).first().click();
  await d.getByLabel(/^Network name/).fill(S.ssid); await d.getByLabel('Wi-Fi password').fill(S.wifi); await save(page);
  await page.getByRole('link', { name: 'Other secrets' }).first().click(); await page.getByRole('button', { name: 'Add secret' }).first().click();
  await d.getByLabel(/^Title/).fill(S.other); await d.getByLabel(/^Secret value/).fill(S.value); await d.getByRole('button', { name: 'Add field' }).click(); await d.getByLabel('Field 1 name').fill('Shelf'); await d.locator('#custom-0').fill(S.field); await save(page);
  await page.getByRole('link', { name: 'Overview' }).click(); await expect(page.getByText('Recently added')).toBeVisible();
  expect(await page.locator('main').innerText()).not.toMatch(new RegExp(`${S.pin}|${S.account}|${S.password}`)); await shot(page, 'vault-overview');
});
test('masks, reveals, searches, filters, edits, stars and deletes', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await unlock(page, '/vault/passwords'); const d = dialog(page); const main = page.locator('main');
  await page.getByRole('button', { name: new RegExp(`^${S.site}`) }).first().click();
  await expect(d.getByText('••••••••').first()).toBeVisible(); await expect(d.getByText(S.password)).toHaveCount(0);
  await d.getByRole('button', { name: 'Reveal password' }).click(); await expect(d.getByText(S.password)).toBeVisible(); await shot(page, 'vault-login');
  await d.getByRole('button', { name: 'Copy password' }).click(); await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(S.password);
  await expect(d.getByRole('link', { name: 'Open website' })).toHaveAttribute('rel', 'noopener noreferrer');
  await d.getByRole('button', { name: 'Add to favourites' }).click(); await expect(d.getByRole('button', { name: 'Remove from favourites' })).toBeVisible();
  await d.getByRole('button', { name: 'Edit' }).click(); await d.getByLabel('Description').fill('Changed'); await d.getByRole('button', { name: 'Save', exact: true }).click(); await expect(d.getByText('Changed')).toBeVisible();
  await d.getByRole('button', { name: 'Close' }).click();
  await page.getByLabel('Search the vault').fill('quill'); await expect(main.getByText('Second site')).toHaveCount(0); await expect(main.getByText(S.site)).toBeVisible();
  await page.getByLabel('Search the vault').fill(S.password); await expect(page.getByText('Nothing matches')).toBeVisible(); await page.getByLabel('Search the vault').fill('');
  await page.getByRole('button', { name: 'Only favourites' }).click(); await expect(main.getByText('Second site')).toHaveCount(0); await page.getByRole('button', { name: 'Only favourites' }).click();
  await page.getByLabel('Filter by category').selectOption('Work'); await expect(page.getByText('Nothing matches')).toBeVisible(); await page.getByLabel('Filter by category').selectOption('');
  await page.getByRole('button', { name: 'Show as table' }).click(); await expect(page.getByRole('table')).toBeVisible(); await shot(page, 'vault-table');

  await page.getByRole('link', { name: 'Bank details' }).first().click(); await expect(main.getByText('•••• 5401')).toBeVisible(); await expect(main.getByText(S.account)).toHaveCount(0);
  await page.getByRole('button', { name: new RegExp(`^${S.bank}`) }).first().click();
  await d.getByRole('button', { name: 'Reveal account number' }).click(); await expect(d.getByText(S.account)).toBeVisible();
  await d.getByRole('button', { name: 'Reveal ATM PIN' }).click(); await expect(d.getByText(S.pin)).toHaveCount(0);
  await d.getByLabel(/Master password/).fill(MASTER); await d.getByRole('button', { name: 'Reveal PIN' }).click(); await expect(d.getByText(S.pin)).toBeVisible({ timeout: 20_000 }); await shot(page, 'vault-pin');
  // Editing without touching the PIN keeps it.
  await d.getByRole('button', { name: 'Edit' }).click(); await d.getByLabel('Branch name').fill('Harbour Road'); await d.getByRole('button', { name: 'Save', exact: true }).click(); await expect(d.getByText('Harbour Road')).toBeVisible();
  await expect(d.getByText(S.pin)).toHaveCount(0); await d.getByRole('button', { name: 'Reveal ATM PIN' }).click(); await d.getByLabel(/Master password/).fill(MASTER); await d.getByRole('button', { name: 'Reveal PIN' }).click(); await expect(d.getByText(S.pin)).toBeVisible({ timeout: 20_000 });
  await d.getByRole('button', { name: 'Close' }).click();

  await page.getByRole('link', { name: 'Private notes' }).first().click(); await page.getByRole('button', { name: new RegExp(`^${S.note}`) }).first().click();
  await expect(d.getByText(S.body)).toHaveCount(0); await d.getByRole('button', { name: 'Reveal note' }).click(); await expect(d.locator('strong', { hasText: S.body })).toBeVisible(); await d.getByRole('button', { name: 'Close' }).click();
  await page.getByRole('link', { name: 'Websites & apps' }).first().click(); await page.getByRole('button', { name: /^Second site/ }).first().click();
  await d.getByRole('button', { name: 'Delete' }).click(); await expect(d.getByText(/permanently deletes/)).toBeVisible(); await d.getByRole('button', { name: 'Delete' }).click();
  await expect(d).toBeHidden(); await expect(main.getByText('Second site')).toHaveCount(0);
});
test('locks on refresh, on leaving, by hand in every tab, and after no activity', async ({ page, context }) => {
  await unlock(page); await page.reload(); await locked(page);
  await unlock(page); await page.getByRole('link', { name: 'Calendar' }).first().click(); await expect(page.getByRole('heading', { name: 'Calendar', level: 1 })).toBeVisible(); await page.goBack(); await locked(page);
  await unlock(page); const second = await context.newPage(); await unlock(second);
  await second.getByRole('button', { name: 'Lock vault', exact: true }).click(); await locked(second); await locked(page); await second.close();
  await page.clock.install(); await unlock(page, '/vault/passwords'); await expect(page.getByText(S.site)).toBeVisible();
  await page.clock.fastForward(4 * 60_000); await expect(page.getByText(S.site)).toBeVisible();
  await page.clock.fastForward(5 * 60_000 + 3000); await expect(page.getByText('Locked because you were away.')).toBeVisible(); await expect(page.getByText(S.site)).toHaveCount(0); await shot(page, 'vault-locked');
});
test('backs up, changes the password, erases, and restores into a new vault', async ({ page }) => {
  const d = dialog(page); await unlock(page, '/vault/security');
  await page.getByRole('button', { name: 'Download backup' }).click(); await d.getByLabel(/Master password/).fill(MASTER);
  const waiting = page.waitForEvent('download'); await d.getByRole('button', { name: 'Download', exact: true }).click();
  const file = await waiting; expect(file.suggestedFilename()).toMatch(/^lifeos-vault-backup-.*\.json$/); backupFile = await file.path(); const text = fs.readFileSync(backupFile, 'utf8');
  for (const s of secrets) expect(text.includes(s), 'the backup holds plaintext').toBe(false);
  await page.getByLabel(/Current master password/).fill(MASTER); await page.getByLabel(/New master password/).fill(NEXT); await page.getByLabel(/Type it again/).fill(NEXT); await page.getByRole('button', { name: 'Change master password' }).click();
  await expect(page.getByText('Master password changed').first()).toBeVisible({ timeout: 20_000 });
  await unlock(page, '/vault/security', NEXT); await shot(page, 'vault-security');
  await page.getByRole('button', { name: 'Erase vault' }).click(); await d.getByLabel(/LifeOS password/).fill(OWNER.password); await d.getByLabel(/Type ERASE/).fill('ERASE'); await d.getByRole('button', { name: 'Erase everything' }).click();
  await expect(page.getByRole('heading', { name: 'Set up your vault' })).toBeVisible();
  expect(await database((db) => db.collection('vault_records').countDocuments())).toBe(0);
  await page.getByLabel(/New master password/).fill(NEXT); await page.getByLabel(/Type it again/).fill(NEXT); await page.getByRole('switch', { name: /nobody can reset/ }).click(); await page.getByRole('button', { name: 'Create vault' }).click();
  await expect(page.getByRole('heading', { name: 'Save your recovery key' })).toBeVisible({ timeout: 20_000 }); recoveryKey = await page.getByLabel('Recovery key').innerText(); secrets.push(recoveryKey); await page.getByRole('button', { name: 'I have saved it' }).click();
  await page.getByRole('link', { name: 'Security & backup' }).click();
  await page.getByLabel('Restore backup').setInputFiles({ name: 'other.json', mimeType: 'application/json', buffer: Buffer.from('{}') }); await d.getByLabel(/Master password of the backup/).fill(MASTER); await d.getByLabel(/Current master password/).fill(NEXT); await d.getByRole('button', { name: 'Restore' }).click(); await expect(d.getByText('This is not a LifeOS vault backup')).toBeVisible(); await d.getByRole('button', { name: 'Cancel' }).click();
  await page.getByLabel('Restore backup').setInputFiles(backupFile); await d.getByLabel(/Master password of the backup/).fill('not this one at all'); await d.getByLabel(/Current master password/).fill(NEXT); await d.getByRole('button', { name: 'Restore' }).click(); await expect(d.getByText('That password does not open this backup')).toBeVisible({ timeout: 20_000 });
  await d.getByLabel(/Master password of the backup/).fill(MASTER); await d.getByRole('button', { name: 'Restore' }).click(); await expect(page.getByText('5 records restored')).toBeVisible({ timeout: 30_000 });
  await page.getByRole('link', { name: 'Bank details' }).first().click(); await page.getByRole('button', { name: new RegExp(`^${S.bank}`) }).first().click(); await d.getByRole('button', { name: 'Reveal ATM PIN' }).click(); await d.getByLabel(/Master password/).fill(NEXT); await d.getByRole('button', { name: 'Reveal PIN' }).click(); await expect(d.getByText(S.pin)).toBeVisible({ timeout: 20_000 }); await d.getByRole('button', { name: 'Close' }).click();
  await page.getByRole('link', { name: 'Activity' }).click(); for (const e of ['Vault erased', 'Encrypted backup created (5 records)', 'Backup restored (5 records)', 'Vault locked (no activity)', 'Vault locked (left the vault)', 'Record deleted (password)']) await expect(page.getByText(e).first(), e).toBeVisible(); await shot(page, 'vault-activity');
});
test('the recovery key sets a new master password', async ({ page }) => {
  const d = dialog(page); await page.goto('/vault'); await locked(page); await page.getByRole('button', { name: 'Use recovery key' }).click();
  await d.getByLabel(/^Recovery key/).fill(recoveryKey.toLowerCase()); await d.getByLabel(/New master password/).fill(MASTER); await d.getByLabel(/Type it again/).fill(MASTER); await d.getByRole('button', { name: 'Recover vault' }).click();
  await expect(page.getByRole('button', { name: 'Lock vault', exact: true })).toBeVisible({ timeout: 20_000 }); await page.getByRole('link', { name: 'Websites & apps' }).first().click(); await expect(page.getByText(S.site)).toHaveCount(1); await expect(page.getByText(S.site)).toBeVisible();
});
for (const [name, viewport] of [['mobile', { width: 375, height: 780 }], ['tablet', { width: 768, height: 1024 }], ['desktop', { width: 1280, height: 850 }]]) {
  test(`open vault fits ${name}`, async ({ page }) => {
    await page.setViewportSize(viewport); await unlock(page);
    const nav = page.getByRole('navigation', { name: 'Vault sections' });
    for (const label of ['Overview', 'Websites & apps', 'Bank details', 'Private notes', 'Wi-Fi & networks', 'Other secrets', 'Password generator', 'Security & backup', 'Activity']) {
      await nav.getByRole('link', { name: label }).click();
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), label).toBeLessThanOrEqual(0); await shot(page, `vault-${name}-${label.replace(/\W+/g, '-')}`);
    }
  });
}
/** A made-up sign-in form, drawn as a picture. */
async function drawLogin(context, name, pass) {
  const drawing = await context.newPage(); const box = (v) => `<div style="border:1px solid #1c5a7a;padding:9px 11px;margin:10px 0;width:240px">${v}</div>`;
  await drawing.setContent(`<div id="x" style="display:inline-block;padding:16px;background:#001e2b;color:#e8edeb;font:13px Arial"><b>Password Authentication</b>${box(name)}${box(pass)}</div>`);
  const buffer = await drawing.locator('#x').screenshot(); await drawing.close(); return { name: 'login.png', mimeType: 'image/png', buffer };
}
test('fills a login from a screenshot without uploading it', async ({ page, context }) => {
  const name = 'kavya2207_db_user'; const pass = 'brisk4715'; secrets.push(name, pass);
  const picture = await drawLogin(context, name, pass);
  await unlock(page, '/vault/passwords'); await page.getByRole('button', { name: 'Add password' }).first().click(); const d = dialog(page);
  await d.getByLabel('Choose a login screenshot').setInputFiles(picture);
  await expect(d.getByText('Filled in: username and password.')).toBeVisible({ timeout: 30_000 });
  await expect(d.getByLabel('Username')).toHaveValue(name); await expect(d.getByLabel(/^Password/).first()).toHaveValue(pass); await expect(d.getByLabel(/^Website or app name/)).toBeFocused();
  await shot(page, 'vault-screenshot'); await page.setViewportSize({ width: 375, height: 780 }); expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0); await shot(page, 'vault-screenshot-mobile');
  await d.getByLabel(/^Website or app name/).fill('Drawn login'); await save(page); await expect(page.getByText('Drawn login').first()).toBeVisible();
  expect(traffic.some((t) => !t.includes('http://localhost:4100') && /https?:/.test(t.split(' ')[1]))).toBe(false);
});
const openWaiting = async (page) => {
  await expect(page.getByText('Your screenshot shows a login.')).toBeVisible({ timeout: 30_000 }); await shot(page, 'vault-waiting');
  await page.getByLabel(/Master password/).fill(MASTER); await page.getByRole('button', { name: 'Unlock vault' }).click();
  await expect(dialog(page).getByText('Filled in: username and password.')).toBeVisible({ timeout: 40_000 });
};
test('Smart Upload takes a login picture to the vault instead of uploading it', async ({ page, context }) => {
  const name = 'meera2208_db_user'; const pass = 'frost4726'; secrets.push(name, pass); const from = traffic.length;
  await page.goto('/upload'); await page.getByLabel('Choose documents').setInputFiles(await drawLogin(context, name, pass));
  await openWaiting(page); const d = dialog(page);
  await expect(d.getByLabel('Username')).toHaveValue(name); await expect(d.getByLabel(/^Password/).first()).toHaveValue(pass); await expect(d.getByLabel(/^Website or app name/)).toBeFocused();
  await d.getByLabel(/^Website or app name/).fill('Sent by upload'); await save(page); await expect(page.getByText('Sent by upload').first()).toBeVisible();
  expect(traffic.slice(from).filter((t) => t.startsWith('POST') && /\/api\/(documents|files)/.test(t))).toEqual([]);
});
test('a login that was already uploaded moves to the vault, and its copy is deleted', async ({ page, context }) => {
  const name = 'tara2206_db_user'; const pass = 'cedar4736'; secrets.push(name, pass);
  const res = await page.request.post('/api/documents', { headers, multipart: { files: await drawLogin(context, name, pass) } }); const id = (await res.json()).uploaded[0].id;
  await page.goto(`/upload/${id}`); await expect(page.getByRole('heading', { name: 'This looks like a login' })).toBeVisible({ timeout: 40_000 }); await shot(page, 'upload-login');
  await page.getByRole('button', { name: 'Move to the vault' }).click(); await openWaiting(page);
  await dialog(page).getByLabel(/^Website or app name/).fill('Moved login'); await save(page);
  await expect(page.getByText('The uploaded picture was deleted')).toBeVisible(); expect((await page.request.get(`/api/documents/${id}`)).status()).toBe(404);
});
test('a picture that is not a login goes back to Smart Upload', async ({ page, context }) => {
  await page.goto('/upload'); await page.getByLabel('Choose documents').setInputFiles(await drawLogin(context, 'shelf2204_label', 'jam4746'));
  await openWaiting(page); await dialog(page).getByRole('button', { name: 'Read it with Smart Upload' }).click();
  await expect(page).toHaveURL(/\/upload\/[a-f\d]{24}$/); await expect(page.getByRole('heading', { name: 'login.png' })).toBeVisible();
});
test('a fingerprint opens the vault, but not ATM PINs, and stops when the device is removed', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 780 });
  const cdp = await page.context().newCDPSession(page); await cdp.send('WebAuthn.enable');
  const { authenticatorId } = await cdp.send('WebAuthn.addVirtualAuthenticator', { options: { protocol: 'ctap2', ctap2Version: 'ctap2_1', transport: 'internal', hasResidentKey: true, hasUserVerification: true, hasPrf: true, isUserVerified: true, automaticPresenceSimulation: true } });
  const finger = (isUserVerified) => cdp.send('WebAuthn.setUserVerified', { authenticatorId, isUserVerified });
  // Notes the secrets the sensor gives, so the last test can look for them everywhere.
  const given = []; await page.exposeFunction('noteSecret', (b64) => { given.push(b64); });
  await page.addInitScript(() => { const get = navigator.credentials.get.bind(navigator.credentials); navigator.credentials.get = async (o) => { const c = await get(o); const f = c?.getClientExtensionResults().prf?.results?.first; if (f) await window.noteSecret(btoa(String.fromCharCode(...new Uint8Array(f)))); return c; }; });
  const d = dialog(page);
  await page.goto('/settings'); await page.getByRole('button', { name: 'Add this device' }).click(); await d.getByLabel('Device name').fill('Vault phone'); await d.getByLabel('Your password').fill(OWNER.password);
  await d.getByRole('switch', { name: /Also ask when I open/ }).click(); await d.getByRole('button', { name: 'Continue' }).click(); await expect(page.getByText('Vault phone')).toBeVisible();
  await unlock(page, '/vault/security'); await page.getByRole('button', { name: 'Turn on for this device' }).click();
  await d.getByLabel(/Master password/).fill('not the master password'); await d.getByRole('button', { name: 'Continue' }).click(); await expect(d.getByText('Master password is incorrect')).toBeVisible({ timeout: 20_000 });
  await d.getByLabel(/Master password/).fill(MASTER); await d.getByRole('button', { name: 'Continue' }).click(); await expect(page.getByText('(this device)')).toBeVisible({ timeout: 20_000 }); await shot(page, 'vault-fingerprint-on');
  // Opening the vault asks by itself, but not straight after locking it.
  await page.goto('/vault/passwords'); await expect(page.getByText(S.site)).toBeVisible();
  await page.getByRole('button', { name: 'Lock vault', exact: true }).click(); await page.waitForTimeout(1000); await locked(page); await shot(page, 'vault-fingerprint-lock');
  await page.getByRole('button', { name: 'Unlock with fingerprint or face' }).click(); await expect(page.getByText(S.site)).toBeVisible();
  await page.goto('/vault/bank'); await page.getByRole('button', { name: new RegExp(`^${S.bank}`) }).first().click(); await d.getByRole('button', { name: 'Reveal ATM PIN' }).click(); await expect(d.getByLabel(/Master password/)).toBeVisible();
  // A refused finger leaves it locked, and the master password still works. The simulated sensor stays blocked after this.
  await finger(false); await page.goto('/vault/passwords'); await locked(page);
  await page.getByRole('button', { name: 'Unlock with fingerprint or face' }).click(); await expect(page.getByRole('alert')).toBeVisible(); await expect(page.getByText(S.site)).toHaveCount(0);
  await unlock(page, '/vault/passwords'); await expect(page.getByText(S.site)).toBeVisible();
  await page.goto('/settings'); await page.getByRole('button', { name: 'Remove Vault phone' }).click(); await page.getByRole('button', { name: 'Remove', exact: true }).click(); await expect(page.getByText('Vault phone')).toHaveCount(0);
  await page.goto('/vault'); await locked(page); await expect(page.getByRole('button', { name: 'Unlock with fingerprint or face' })).toHaveCount(0);
  expect(given.length).toBeGreaterThan(2); for (const g of new Set(given)) secrets.push(g, g.replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, ''));
});
test('nothing readable reached the network, the console, browser storage or MongoDB', async ({ page }) => {
  await unlock(page, '/vault/passwords'); await expect(page.getByText(S.site)).toBeVisible();
  const kept = await page.evaluate(async () => {
    const caches_ = []; for (const n of await caches.keys()) for (const r of await (await caches.open(n)).keys()) caches_.push(r.url);
    return JSON.stringify({ local: { ...localStorage }, session: { ...sessionStorage }, dbs: (await indexedDB.databases()).map((d) => d.name), caches: caches_, url: location.href, history: history.state });
  });
  expect(kept).not.toContain('/api/'); const stored = await dump(); expect(stored).toContain('vault_records'); expect(traffic.some((t) => t.includes('/api/vault/records'))).toBe(true);
  for (const s of secrets) for (const [where, text] of [['request', traffic.join('\n')], ['console', logs.join('\n')], ['browser storage', kept], ['database', stored]]) {
    // Also in the forms a value could hide in: JSON escaping, URL and base64 encoding.
    for (const form of [s, JSON.stringify(s).slice(1, -1), encodeURIComponent(s), Buffer.from(s).toString('base64').replace(/=+$/, '')]) expect(text.includes(form), `a secret is readable in ${where}`).toBe(false);
  }
  expect(logs.filter((l) => /pageerror|Content Security/.test(l))).toEqual([]);
});
