import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode } from 'react';
import { Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../shared/lib/api.js';
import { mockApi, renderApp } from '../../test/render.jsx';
import { Attachments } from './components/files.jsx';
import { formatSize, trail } from './data.js';
import { FilesPage } from './pages/files-page.jsx';
import { clearUploads } from './upload-queue.js';

const NONE = { download: false, import: false, star: false, rename: false, move: false, copy: false, trash: false, restore: false, delete: false, edit: false, scan: false };
const mine = { id: 'f1', source: 'lifeos', name: 'Resume.pdf', mimeType: 'application/pdf', extension: 'pdf', kind: 'pdf', isFolder: false, size: 2048, createdAt: '2026-12-20T05:00:00Z', modifiedAt: '2026-12-20T05:00:00Z', starred: false, trashed: false, folderId: null, tags: [], category: null, can: { ...NONE, download: true, star: true, rename: true, move: true, copy: true, trash: true, edit: true, scan: true } };
const theirs = { ...mine, id: 'g1', source: 'google_drive', name: 'Trip plan', webViewLink: 'https://drive.google.com/x', size: null, can: { ...NONE, download: true, import: true } };
const off = { configured: true, state: 'none' }; const on = { configured: true, state: 'connected', email: 'me@example.com', name: 'Me', access: 'read' };
const base = { 'GET /files/settings': { maxMb: 1, quotaMb: 0, types: ['pdf', 'txt'], storage: 'local', scanning: false }, 'GET /drive': on, 'GET /files/folders': [], 'GET /files/uploads': [], 'GET /files/items': { items: [mine, theirs], next: null, sources: { google_drive: { state: 'connected' } } } };
const show = (route, routes, wrap = (x) => x) => { const calls = mockApi({ ...base, ...routes }); renderApp(wrap(<Routes><Route path="/files/*" element={<FilesPage />} /></Routes>), { route }); return calls; };
beforeEach(() => { localStorage.clear(); clearUploads(); });

describe('my files', () => {
  it('lists both places with a badge, and offers only what is allowed', async () => {
    show('/files/all');
    const drive = (await screen.findByRole('link', { name: /Trip plan/ })).closest('li');
    expect(within(drive).getByText('Google Drive')).toBeInTheDocument();
    await userEvent.click(within(drive).getByRole('button', { name: 'Actions for Trip plan' }));
    const names = (await screen.findAllByRole('menuitem')).map((m) => m.textContent);
    expect(names).toEqual(['Download', 'Details', 'Copy into LifeOS', 'Open in Google Drive']);
  });
  it('searches, sorts and filters on the server', async () => {
    const calls = show('/files/all', { 'GET /files/tags': ['visa'] });
    await userEvent.type(await screen.findByLabelText('Search files'), 'res');
    await userEvent.selectOptions(screen.getByLabelText('Sort by'), 'Largest'); await userEvent.click(screen.getByRole('button', { name: 'Filters' })); await userEvent.selectOptions(screen.getByLabelText('Type'), 'PDF');
    await waitFor(() => expect(calls.filter((c) => c.key === 'GET /files/items').at(-1).params).toEqual({ source: 'all', sort: 'size', dir: 'desc', kind: 'pdf', q: 'res' }));
  });
  it('says when Google Drive is missing from a list', async () => {
    show('/files/all', { 'GET /files/items': { items: [mine], next: null, sources: { google_drive: { state: 'expired' } } } });
    expect(await screen.findByText(/needs to be connected again/)).toBeInTheDocument(); expect(screen.getByRole('link', { name: /Resume.pdf/ })).toBeInTheDocument();
  });
  it('asks before putting a Drive file in the trash, and not for a LifeOS file', async () => {
    const calls = show('/files/all', { 'GET /files/items': { items: [mine, { ...theirs, can: { ...theirs.can, trash: true } }], next: null, sources: {} }, 'POST /files/items/google_drive/g1/trash': {}, 'POST /files/items/lifeos/f1/trash': {} });
    await userEvent.click(await screen.findByRole('button', { name: 'Actions for Trip plan' })); await userEvent.click(await screen.findByRole('menuitem', { name: 'Move to Google Drive trash' }));
    expect(await screen.findByText(/changes the original/)).toBeInTheDocument(); expect(calls.some((c) => c.key.startsWith('POST'))).toBe(false);
    await userEvent.click(screen.getByRole('button', { name: 'Move to trash' })); await waitFor(() => expect(calls.some((c) => c.key.endsWith('g1/trash'))).toBe(true));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await userEvent.click(screen.getByRole('button', { name: 'Actions for Resume.pdf' })); await userEvent.click(await screen.findByRole('menuitem', { name: 'Move to trash' })); await waitFor(() => expect(calls.some((c) => c.key.endsWith('f1/trash'))).toBe(true));
  });
  it('refuses unsuitable files at once, and asks about a duplicate', async () => {
    const calls = show('/files/uploads', { 'POST /files/uploads': { id: 'u1' }, 'PUT /files/uploads/u1/content': (_, p) => { if (!p?.allowDuplicate) throw new ApiError({ status: 409, code: 'DUPLICATE_FILE', message: 'Same content as “Old.txt”.' }); return {}; } });
    await screen.findByText(/up to 1 MB each/);
    const input = screen.getAllByLabelText('Choose files to store')[0];
    await userEvent.upload(input, [new File(['x'], 'run.exe'), new File([new Uint8Array(1024 * 1024 + 1)], 'big.pdf'), new File(['hello'], 'new.txt')], { applyAccept: false });
    expect(await screen.findByText(/This type can't be stored/)).toBeInTheDocument(); expect(screen.getByText('Larger than 1 MB')).toBeInTheDocument();
    expect(calls.filter((c) => c.key === 'POST /files/uploads').map((c) => c.body)).toEqual([{ name: 'new.txt', size: 5, folderId: null }]);
    await userEvent.click(await screen.findByRole('button', { name: 'Store it anyway' })); expect(await screen.findByText('Stored')).toBeInTheDocument();
    expect(calls.filter((c) => c.key === 'POST /files/uploads')).toHaveLength(1);
  });
  it('finishes the Google sign-in once, and hides the code from the address', async () => {
    const replace = vi.spyOn(window.history, 'replaceState');
    const calls = show('/files/drive/connect?code=abc&state=xyz', { 'POST /drive/connect/finish': on, 'GET /files/items': { items: [], next: null, sources: {} } }, (x) => <StrictMode>{x}</StrictMode>);
    expect(await screen.findByRole('tab', { name: 'My Drive' })).toBeInTheDocument();
    expect(calls.filter((c) => c.key === 'POST /drive/connect/finish').map((c) => c.body)).toEqual([{ code: 'abc', state: 'xyz' }]); expect(replace.mock.calls[0][2]).toBe('/files/drive/connect');
  });
  it('never claims a connection that was refused or not set up', async () => {
    const calls = show('/files/drive/connect?error=access_denied&state=x', { 'GET /drive': off });
    expect(await screen.findByText(/chose not to allow access/)).toBeInTheDocument(); expect(calls.some((c) => c.key.startsWith('POST'))).toBe(false);
  });
  it('explains the setup when the server has no Google settings', async () => {
    show('/files/drive', { 'GET /drive': { configured: false, state: 'none' } });
    expect(await screen.findByText(/isn't set up on this server/)).toBeInTheDocument(); expect(screen.queryByRole('button', { name: /Connect/ })).toBeNull();
  });
  it('links a Drive file to a record without copying it', async () => {
    const onChange = vi.fn();
    const calls = mockApi({ ...base, 'GET /files/items': (_, p) => ({ items: [p.source === 'lifeos' ? mine : theirs], next: null, sources: {} }), 'POST /files/references': { id: 'ref1' } });
    renderApp(<Attachments value={[]} onChange={onChange} />);
    await userEvent.click(screen.getByRole('button', { name: 'From My Files' })); await userEvent.click(await screen.findByRole('tab', { name: 'Google Drive' })); await userEvent.click(await screen.findByRole('button', { name: /Trip plan/ }));
    await waitFor(() => expect(onChange).toHaveBeenCalledWith(['ref1'])); expect(calls.some((c) => c.key === 'POST /files/import')).toBe(false);
  });
  it('formats sizes and survives a folder loop', () => {
    expect([0, 1536, 5 * 1024 ** 3, null].map(formatSize)).toEqual(['0 bytes', '1.5 KB', '5.0 GB', 'Size not given']);
    expect(trail([{ id: 'a', parentId: 'b' }, { id: 'b', parentId: 'a' }], 'a')).toHaveLength(2);
  });
});
