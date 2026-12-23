import { act, configure, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderApp } from '../../test/render.jsx';
import { api } from '../../shared/lib/api.js';
import { createVault, newId, openBothKeys, fromPassword, sealPin, sealRecord } from './lib/crypto.js';
import { readLogin } from './lib/read-login.js';
import { FormattedText } from './components/formatted-text.jsx';
import { VaultPage } from './pages/vault-page.jsx';

configure({ asyncUtilTimeout: 8000 }); // real key derivation takes about a second
vi.mock('./lib/read-login.js', () => ({ readLogin: vi.fn() }));
const PASSWORD = 'correct horse battery staple 9';
const page = <Routes><Route path="/vault/*" element={<VaultPage />} /><Route path="/away" element={<p>Elsewhere</p>} /></Routes>;
let vault; let records; let sent;
const now = new Date().toISOString();
const record = async (type, data, extra) => { const id = extra?.id ?? newId(); return { id, type, payload: await sealRecord(vault.key, type, id, data), favorite: false, revision: 1, lastAccessedAt: null, createdAt: now, updatedAt: now }; };
const login = (name, password, extra) => ({ name, url: 'https://example.com', username: `${name}-user`, email: '', password, category: 'Work', description: '', notes: '', ...extra });

beforeAll(async () => { vault = await createVault(PASSWORD, { withRecovery: false }); }, 60_000);
/** Acts like the real API for the calls used here, and keeps everything it was sent. */
beforeEach(() => {
  records = []; sent = [];
  const { master } = vault.request; const fail = (status, code, message) => { throw Object.assign(new Error(message), { status, code }); };
  vi.spyOn(api, 'request').mockImplementation(async ({ method, url, data, headers }) => {
    sent.push({ method, url, data });
    const at = `${method} ${url.replace('/vault', '')}`;
    if (at === 'GET ') return { initialized: true, kdf: master.kdf, hasRecovery: false, autoLockMinutes: 5 };
    if (at === 'POST /unlock') return data.proof === master.proof ? { token: 'tok', key: master.keys.vault } : fail(403, 'BAD_MASTER_PASSWORD', 'Master password is incorrect');
    if (at === 'POST /verify') return data.proof === master.proof ? { keys: master.keys } : fail(403, 'BAD_MASTER_PASSWORD', 'Master password is incorrect');
    if (headers['X-Vault-Token'] !== 'tok') fail(423, 'VAULT_LOCKED', 'The vault is locked');
    if (at === 'GET /records') return { records, categories: [] };
    if (at === 'POST /records') return { ...data, revision: 1, lastAccessedAt: null, createdAt: now, updatedAt: now };
    if (at.endsWith('/access')) { const { payload: _, ...meta } = records.find((r) => url.includes(r.id)); return { ...meta, lastAccessedAt: now }; }
    if (at === 'POST /lock') return null;
    throw new Error(`Unexpected request: ${at}`);
  });
});
async function unlock(route = '/vault', password = PASSWORD) {
  const view = renderApp(page, { route });
  fireEvent.change(await screen.findByLabelText(/Master password/), { target: { value: password } });
  fireEvent.click(screen.getByRole('button', { name: 'Unlock vault' }));
  return view;
}
/** The card of a record, not the star or copy button next to it. */
const card = async (name) => (await screen.findAllByRole('button', { name: new RegExp(`^${name}(?!:)`) }))[0];
describe('vault', () => {
  it('stays locked with a wrong password', async () => {
    await unlock('/vault', 'not the password');
    expect(await screen.findByText('Master password is incorrect')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Vault locked' })).toBeInTheDocument();
    expect(sent.some((c) => c.url.includes('/records'))).toBe(false);
  });
  it('hides a password until revealed, points out reuse, and locks away everything on screen', async () => {
    records = [await record('login', login('Mail', 'S3cret-one!')), await record('login', login('Shop', 'S3cret-one!'))];
    await unlock('/vault/passwords');
    await userEvent.click(await card('Mail'));
    const d = within(await screen.findByRole('dialog'));
    expect(d.getByText(/also used for Shop/)).toBeInTheDocument();
    expect(document.body.innerHTML).not.toContain('S3cret-one!');
    await userEvent.click(d.getByRole('button', { name: 'Reveal password' }));
    expect(d.getByText('S3cret-one!')).toBeInTheDocument();
    await userEvent.click(d.getByRole('button', { name: 'Close' }));
    await userEvent.click(screen.getByRole('button', { name: 'Lock vault' }));
    expect(await screen.findByRole('heading', { name: 'Vault locked' })).toBeInTheDocument();
    expect(document.body.innerHTML).not.toMatch(/S3cret|Mail|Shop/);
    expect(sent.find((c) => c.url === '/vault/lock').data).toEqual({ reason: 'manual' });
  });
  it('asks for the master password again before showing an ATM PIN', async () => {
    const id = newId(); const { pin } = await openBothKeys(await fromPassword(PASSWORD, vault.request.master.kdf), vault.request.master.keys);
    records = [await record('bank', { bankName: 'State Bank', holder: 'Asha', accountNumber: '123456789012', ifsc: '', branch: '', accountType: 'Savings', upiId: '', notes: '', pin: await sealPin(pin, id, '4821') }, { id })];
    await unlock('/vault/bank');
    await userEvent.click(await card('State Bank'));
    const d = within(await screen.findByRole('dialog'));
    expect(document.body.textContent).toContain('•••• 9012'); expect(document.body.textContent).not.toMatch(/123456789012|4821/);
    await userEvent.click(d.getByRole('button', { name: 'Reveal ATM PIN' }));
    fireEvent.change(d.getByLabelText(/Master password/), { target: { value: 'wrong password!' } }); await userEvent.click(d.getByRole('button', { name: 'Reveal PIN' }));
    expect(await d.findByText('Master password is incorrect')).toBeInTheDocument(); expect(document.body.textContent).not.toContain('4821');
    fireEvent.change(d.getByLabelText(/Master password/), { target: { value: PASSWORD } }); await userEvent.click(d.getByRole('button', { name: 'Reveal PIN' }));
    expect(await d.findByText('4821')).toBeInTheDocument();
    expect(d.queryByRole('button', { name: /Copy atm pin/i })).toBeNull();
  }, 30_000);
  it('sends only encrypted content when saving', async () => {
    await unlock('/vault/passwords');
    await userEvent.click((await screen.findAllByRole('button', { name: 'Add password' }))[0]);
    const d = within(await screen.findByRole('dialog'));
    await userEvent.type(d.getByLabelText(/^Website or app name/), 'Zed Portal'); await userEvent.type(d.getByLabelText(/^Password/), 'Zebra-Quilt-77');
    await userEvent.click(d.getByRole('button', { name: 'Save' }));
    expect(await card('Zed Portal')).toBeInTheDocument();
    expect(sent.find((c) => c.method === 'POST' && c.url === '/vault/records').data).toEqual({ id: expect.stringMatching(/^[a-f\d]{24}$/), type: 'login', favorite: false, payload: { v: 1, salt: expect.any(String), iv: expect.any(String), ct: expect.any(String) } });
    expect(JSON.stringify(sent)).not.toMatch(/Zed Portal|Zebra-Quilt/); expect(JSON.stringify(sent)).not.toContain(PASSWORD);
  });
  it('locks after no activity, even if the timer was asleep', async () => {
    records = [await record('note', { title: 'Quiet note', content: 'hush', category: 'Personal Secrets', tags: [] })];
    await unlock('/vault/notes'); await card('Quiet note');
    act(() => {}); // lets React start the idle timer before the clock moves
    const later = Date.now() + 5 * 60_000 + 1000; vi.spyOn(Date, 'now').mockReturnValue(later);
    act(() => { fireEvent.pointerMove(window); });
    expect(await screen.findByText('Locked because you were away.')).toBeInTheDocument();
    expect(document.body.textContent).not.toContain('Quiet note');
    expect(sent.find((c) => c.url === '/vault/lock').data).toEqual({ reason: 'inactivity' });
  });
  it('locks when the vault is left', async () => {
    const view = await unlock(); await screen.findByRole('button', { name: 'Lock vault' });
    view.unmount();
    await waitFor(() => expect(sent.find((c) => c.url === '/vault/lock')?.data).toEqual({ reason: 'left' }));
  });
  it('shows a damaged record as unreadable and still opens the rest', async () => {
    const bad = await record('login', login('Broken', 'x')); bad.payload = { ...bad.payload, iv: bad.payload.salt.slice(0, 16) };
    records = [bad, await record('login', login('Fine', 'y'))];
    await unlock('/vault/passwords');
    expect(await screen.findByText('Unreadable record')).toBeInTheDocument(); expect(await card('Fine')).toBeInTheDocument();
  });
  it('never turns note text into HTML', () => {
    const { container } = renderApp(<FormattedText text={'# Title\n- one **bold**\n- two\n<img src=x onerror=alert(1)>'} />);
    expect(container.querySelector('img')).toBeNull(); expect(container.querySelectorAll('li')).toHaveLength(2); expect(container.querySelector('strong').textContent).toBe('bold');
  });
  it('fills a login from a screenshot, then waits for the website name', async () => {
    readLogin.mockResolvedValue({ username: 'ravi_db_user', email: '', password: 'made-up-4715', unsure: ['username'] }); URL.createObjectURL = () => 'blob:x'; URL.revokeObjectURL = () => {};
    await unlock('/vault/passwords'); await userEvent.click((await screen.findAllByRole('button', { name: 'Add password' }))[0]);
    const d = within(await screen.findByRole('dialog')); const before = sent.length;
    await userEvent.upload(d.getByLabelText('Choose a login screenshot'), new File(['x'], 'login.png', { type: 'image/png' }));
    expect(await d.findByText('Filled in: username and password.')).toBeInTheDocument(); expect(d.getByText(/in the username were hard to read/)).toBeInTheDocument();
    expect(d.getByLabelText('Username')).toHaveValue('ravi_db_user'); expect(d.getByLabelText(/^Password( \*)?$/)).toHaveValue('made-up-4715');
    expect(d.getByLabelText(/^Website or app name/)).toHaveFocus(); expect(sent).toHaveLength(before);
    await userEvent.click(d.getByRole('button', { name: 'Save' })); expect(await d.findByText('Website or app name is required')).toBeInTheDocument(); expect(sent).toHaveLength(before);
    await userEvent.type(d.getByLabelText(/^Website or app name/), 'Atlas'); await userEvent.click(d.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(sent.some((c) => c.method === 'POST' && c.url === '/vault/records')).toBe(true)); expect(JSON.stringify(sent)).not.toContain('made-up-4715');
  });
  it('says so when a picture has no login', async () => {
    readLogin.mockResolvedValue({ username: '', email: '', password: '', unsure: [] });
    await unlock('/vault/passwords'); await userEvent.click((await screen.findAllByRole('button', { name: 'Add password' }))[0]);
    await userEvent.upload(await screen.findByLabelText('Choose a login screenshot'), new File(['x'], 'cat.png', { type: 'image/png' }));
    expect(await screen.findByText(/No username or password was found/)).toBeInTheDocument();
  });
});
