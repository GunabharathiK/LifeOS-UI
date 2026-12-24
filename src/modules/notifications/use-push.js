import { useCallback, useEffect, useState } from 'react';
import { api } from '../../shared/lib/api.js';

const CHANGED = 'push-changed';
const TURNED_OFF = 'push-turned-off';
export const stored = {
  get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* private mode */ } },
};
const supported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const keyBytes = (b64) => Uint8Array.from(atob(b64.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (b64.length % 4)) % 4)), (c) => c.charCodeAt(0));
const sameKey = (buffer, bytes) => { const a = new Uint8Array(buffer); return a.length === bytes.length && a.every((v, i) => v === bytes[i]); };
/** On the first visit the worker is still installing, so production waits for it. Development has none, and ready would never settle. */
async function registration() {
  if (!(await navigator.serviceWorker.getRegistration()) && !import.meta.env.PROD) return null;
  return Promise.race([navigator.serviceWorker.ready, new Promise((r) => { setTimeout(r, 15_000, null); })]);
}
/** Makes sure this device has a working subscription and the server knows it. Permission must already be granted. */
async function register() {
  const { configured, publicKey } = await api.get('/notifications/push');
  if (!configured) throw new Error('Push keys are not set on the server. Run "npm run setup" or see the README.');
  const reg = await registration();
  if (!reg) throw new Error('The app is still being prepared. Reload the page and try again.');
  const key = keyBytes(publicKey);
  let sub = await reg.pushManager.getSubscription();
  // One made with the server's previous keys would never receive anything.
  if (sub?.options?.applicationServerKey && !sameKey(sub.options.applicationServerKey, key)) { await sub.unsubscribe(); sub = null; }
  const isNew = !sub;
  sub ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  const { endpoint, keys } = sub.toJSON();
  try { await api.post('/notifications/push', { endpoint, keys }); } catch (err) { if (isNew) await sub.unsubscribe(); throw err; }
}
/** Restores a lost subscription when the app opens, unless reminders were turned off here on purpose. */
export async function repairPush() {
  if (!supported() || Notification.permission !== 'granted' || stored.get(TURNED_OFF)) return;
  await register();
  window.dispatchEvent(new Event(CHANGED));
}

/** state: loading | unsupported | no-worker | denied | off | on */
export function usePush() {
  const [state, setState] = useState('loading');
  const refresh = useCallback(async () => {
    if (!supported()) return setState('unsupported');
    if (Notification.permission === 'denied') return setState('denied');
    const reg = await registration();
    if (!reg) return setState('no-worker');
    return setState(Notification.permission === 'granted' && (await reg.pushManager.getSubscription()) ? 'on' : 'off');
  }, []);
  useEffect(() => {
    refresh();
    window.addEventListener(CHANGED, refresh);
    return () => window.removeEventListener(CHANGED, refresh);
  }, [refresh]);
  const changed = () => window.dispatchEvent(new Event(CHANGED));
  const enable = async () => {
    // Asked before anything else: Safari only shows the question directly after a tap.
    if ((await Notification.requestPermission()) !== 'granted') { changed(); throw new Error('Notifications were not allowed. You can change this in your browser settings.'); }
    await register();
    stored.set(TURNED_OFF, null);
    changed();
  };
  const disable = async () => {
    const sub = await (await registration())?.pushManager.getSubscription();
    if (sub) { await api.delete('/notifications/push', { data: { endpoint: sub.endpoint } }); await sub.unsubscribe(); }
    stored.set(TURNED_OFF, '1');
    changed();
  };
  return { state, enable, disable };
}
