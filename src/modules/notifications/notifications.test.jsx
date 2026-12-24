import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { mockApi, renderApp, testUser } from '../../test/render.jsx';
import { NotificationPrompt, NotificationSettings } from './index.js';

const KEY = 'AQID'; // bytes 1, 2, 3
let device; let order;
const subscription = (key = [1, 2, 3]) => ({
  endpoint: 'https://fcm.googleapis.com/x', options: { applicationServerKey: new Uint8Array(key).buffer },
  toJSON: () => ({ endpoint: 'https://fcm.googleapis.com/x', keys: { p256dh: 'p', auth: 'a' } }), unsubscribe: vi.fn(async () => { device.sub = null; }),
});
const routes = () => ({
  'GET /notifications/push': () => { order.push('server'); return { configured: true, publicKey: KEY }; },
  'POST /notifications/push': null, 'DELETE /notifications/push': null,
});
beforeEach(() => {
  localStorage.clear(); order = []; device = { sub: null };
  const reg = { pushManager: { getSubscription: async () => device.sub, subscribe: vi.fn(async () => { device.sub = subscription(); return device.sub; }) } };
  device.reg = reg;
  Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: { getRegistration: async () => reg, ready: Promise.resolve(reg) } });
  vi.stubGlobal('PushManager', class {});
  vi.stubGlobal('Notification', { permission: 'default', requestPermission: vi.fn(async () => { order.push('permission'); Notification.permission = device.answer ?? 'granted'; return Notification.permission; }) });
});
afterEach(() => { delete navigator.serviceWorker; vi.unstubAllGlobals(); });

describe('reminders on this device', () => {
  it('asks after login, requests permission before anything else, and registers the device', async () => {
    const calls = mockApi(routes());
    renderApp(<NotificationPrompt />);
    await userEvent.click(await screen.findByRole('button', { name: 'Turn on reminders' }));
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Turn on reminders' })).toBeNull());
    expect(order).toEqual(['permission', 'server']);
    expect(calls.at(-1)).toMatchObject({ key: 'POST /notifications/push', body: { endpoint: 'https://fcm.googleapis.com/x' } });
  });
  it('explains a refusal, and stays away after Not now', async () => {
    device.answer = 'denied'; mockApi(routes());
    const { unmount } = renderApp(<NotificationPrompt />);
    await userEvent.click(await screen.findByRole('button', { name: 'Turn on reminders' }));
    expect(await screen.findByText(/Notifications are blocked/)).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Not now' }));
    unmount(); renderApp(<NotificationPrompt />);
    await new Promise((r) => { setTimeout(r, 50); });
    expect(screen.queryByText(/Notifications are blocked/)).toBeNull();
  });
  it('restores a lost or outdated registration when the app opens', async () => {
    Notification.permission = 'granted'; const old = subscription([9, 9, 9]); device.sub = old;
    const calls = mockApi(routes());
    renderApp(<NotificationPrompt />);
    await waitFor(() => expect(calls.some((c) => c.key === 'POST /notifications/push')).toBe(true));
    expect(old.unsubscribe).toHaveBeenCalled();
    expect(device.reg.pushManager.subscribe).toHaveBeenCalledTimes(1);
  });
  it('does not turn itself back on after being turned off here', async () => {
    Notification.permission = 'granted'; localStorage.setItem('push-turned-off', '1');
    const calls = mockApi(routes());
    renderApp(<NotificationPrompt />);
    expect(await screen.findByRole('button', { name: 'Turn on reminders' })).toBeVisible();
    expect(calls).toEqual([]);
  });
});
describe('notification settings', () => {
  it('ticks the sections that remind, and saves the unticked ones as muted', async () => {
    const prefs = { ...testUser.preferences.notifications, quietFrom: null, quietTo: null };
    testUser.preferences.notifications = prefs;
    const calls = mockApi({ ...routes(), 'PATCH /auth/me': { user: testUser } });
    renderApp(<NotificationSettings />);
    const planner = screen.getByRole('checkbox', { name: 'Daily Planner' });
    expect(planner).toBeChecked();
    expect(screen.queryByText(/Your reminders are turned off/)).toBeNull();
    await userEvent.click(planner);
    await userEvent.click(screen.getByRole('button', { name: 'Save notification settings' }));
    await waitFor(() => expect(calls.at(-1).key).toBe('PATCH /auth/me'));
    expect(calls.at(-1).body.preferences.notifications.mutedModules).toEqual(['planner']);
  });
});
