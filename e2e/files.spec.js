import fs from 'node:fs';
import { expect, test } from '@playwright/test';
import { call, shot } from './fixtures.js';
import { fromApi } from './api.js';

const { docx, xlsx } = await fromApi('test/support/office.js');

const text = (name, content) => ({ name, mimeType: 'text/plain', buffer: Buffer.from(content) });
const choose = (page, files) => page.getByLabel('Choose files to store').last().setInputFiles(files);

test('upload, open, organise, delete and restore a LifeOS file', async ({ page }) => {
  await page.goto('/files/folders');
  await page.getByRole('button', { name: 'Add suggested folders' }).click();
  await page.getByRole('link', { name: /Personal Documents/ }).click();
  await choose(page, [text('Packing.txt', 'Sunscreen and a hat')]);
  const uploads = page.getByText('Stored', { exact: true });
  await expect(uploads).toBeVisible();
  await page.getByRole('link', { name: /Packing\.txt/ }).click();
  await expect(page.getByText('Sunscreen and a hat')).toBeVisible();
  await page.getByLabel('Tags').fill('goa, trip');
  await page.getByLabel('Category').selectOption({ label: 'Personal' });
  await page.getByRole('button', { name: 'Save details' }).click();
  await expect(page.getByText('Saved', { exact: true })).toBeVisible();
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download' }).click();
  expect(fs.readFileSync(await (await downloading).path(), 'utf8')).toBe('Sunscreen and a hat');
  await page.getByRole('button', { name: 'More actions' }).click();
  await page.getByRole('menuitem', { name: 'Move to trash' }).click();
  await expect(page).not.toHaveURL(/\/files\/view\//); // the app leaves the file's page once it is in the trash
  await page.goto('/files/trash');
  await page.getByRole('button', { name: 'Actions for Packing.txt' }).click();
  await page.getByRole('menuitem', { name: 'Restore' }).click();
  await expect(page.getByText('The trash is empty')).toBeVisible();
  await page.goto('/files/all');
  await page.getByLabel('Search files').fill('pack');
  await expect(page.getByRole('link', { name: /Packing\.txt/ })).toBeVisible();
  // the same content again is noticed
  await page.goto('/files/uploads');
  await choose(page, [text('Copy.txt', 'Sunscreen and a hat')]);
  await expect(page.getByRole('button', { name: 'Store it anyway' })).toBeVisible();
  await page.getByRole('button', { name: 'Skip' }).click();
});
test('previews Office files, pictures and PDFs', async ({ page }) => {
  await page.goto('/files/uploads');
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
  await choose(page, [{ name: 'Letter.docx', mimeType: '', buffer: docx('Dear team') }, { name: 'Costs.xlsx', mimeType: '', buffer: xlsx() }, { name: 'Dot.png', mimeType: 'image/png', buffer: png }, { name: 'Ticket.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF') }]);
  await expect(page.getByText('Stored', { exact: true }).first()).toBeVisible();
  const { items } = await expect.poll(async () => (await call(page, 'get', '/files/items?source=lifeos')).items.filter((i) => /Letter|Costs|Dot|Ticket/.test(i.name)).length).toBe(4).then(() => call(page, 'get', '/files/items?source=lifeos'));
  const open = (name) => page.goto(`/files/view/lifeos/${items.find((i) => i.name === name).id}`);
  await open('Letter.docx'); await expect(page.getByText('Dear team')).toBeVisible();
  await open('Costs.xlsx'); await expect(page.getByRole('cell', { name: 'Rice' })).toBeVisible(); await shot(page, 'files-sheet');
  await open('Dot.png'); await expect.poll(() => page.getByRole('img', { name: 'Dot.png' }).evaluate((i) => i.naturalWidth)).toBe(1);
  await open('Ticket.pdf'); await expect(page.locator('iframe[title="Ticket.pdf"]')).toBeVisible();
});
test('connects Google Drive, browses it, attaches a file and disconnects', async ({ page }) => {
  await page.goto('/files/drive');
  await page.getByRole('button', { name: 'Connect Google Drive' }).click();
  await expect(page.getByText('Connected to drive.owner@example.com')).toBeVisible();
  await expect(page).toHaveURL(/\/files\/drive$/);
  await page.getByRole('link', { name: /Trips/ }).click();
  await page.getByRole('link', { name: /Goa/ }).click();
  await expect(page.getByRole('navigation', { name: 'Google Drive folders' })).toContainText('Trips');
  await page.getByRole('link', { name: /Goa plan/ }).click();
  await expect(page.getByText('Day one: the beach')).toBeVisible();
  await page.goto('/files/all');
  await expect(page.getByRole('link', { name: /Drive notes/ })).toBeVisible();
  await shot(page, 'files-all');
  // view-only access offers no changes until they are allowed
  await page.getByRole('button', { name: 'Actions for Drive notes.txt' }).click();
  await expect(page.getByRole('menuitem', { name: 'Copy into LifeOS' })).toBeVisible();
  await expect(page.getByRole('menuitem', { name: 'Rename' })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await page.goto('/files/settings');
  await page.getByRole('button', { name: 'Allow changes' }).click();
  await expect(page).toHaveURL(/\/files\/drive$/);
  await page.getByRole('button', { name: 'Actions for Drive notes.txt' }).click();
  await page.getByRole('menuitem', { name: 'Rename' }).click();
  await page.getByRole('dialog').getByLabel(/^Name/).fill('Renamed notes.txt');
  await page.getByRole('dialog').getByRole('button', { name: 'Rename' }).click();
  await expect(page.getByRole('link', { name: /Renamed notes/ })).toBeVisible();
  // a job application links to the Drive file
  await page.goto('/career?new=1');
  const dialog = page.getByRole('dialog', { name: /application/i });
  await dialog.getByLabel(/^Company \*|^Company$/).first().fill('Drive Corp');
  await dialog.getByLabel(/^Job title/).fill('Engineer');
  await dialog.getByRole('button', { name: 'From My Files' }).click();
  const picker = page.getByRole('dialog', { name: 'Choose from My Files' });
  await picker.getByRole('tab', { name: 'Google Drive' }).click();
  await picker.getByRole('button', { name: /Renamed notes/ }).click();
  await expect(dialog.getByRole('link', { name: /Renamed notes/ })).toBeVisible();
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.goto('/files/view/google_drive/notes');
  await page.getByRole('link', { name: /Drive Corp/ }).click();
  await expect(page).toHaveURL(/career/);
});
test('every My Files page fits a phone and a tablet', async ({ page }) => {
  const errors = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  const [folder] = await call(page, 'get', '/files/folders'); const { items } = await call(page, 'get', '/files/items?source=lifeos');
  for (const [name, width] of [['phone', 375], ['tablet', 768], ['desktop', 1280]]) {
    await page.setViewportSize({ width, height: 850 });
    for (const path of ['', '/all', '/uploads', '/drive', '/drive/trips', '/recent', '/starred', '/folders', `/folders/${folder.id}`, '/trash', '/storage', '/settings', `/view/lifeos/${items.find((i) => i.name === 'Costs.xlsx').id}`, '/view/google_drive/plan']) {
      await page.goto(`/files${path}`);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await expect(page.locator('main [role=status]')).toHaveCount(0);
      await expect(page.getByRole('alert')).toHaveCount(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), `${path} at ${width}`).toBeLessThanOrEqual(0);
      await shot(page, `files-${name}${path.replace(/[a-f\d]{24}/, 'id').replaceAll('/', '-')}`);
    }
  }
  expect(errors).toEqual([]);
  await page.goto('/files/settings');
  await page.getByRole('button', { name: 'Disconnect' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Disconnect' }).click();
  await expect(page.getByRole('button', { name: 'Connect Google Drive' })).toBeVisible();
});
