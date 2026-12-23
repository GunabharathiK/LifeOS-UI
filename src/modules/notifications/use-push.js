import { useCallback, useEffect, useState } from 'react';
import { api } from '../../shared/lib/api.js';

const supported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const keyBytes = (b64) => Uint8Array.from(atob(b64.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (b64.length % 4)) % 4)), (c) => c.charCodeAt(0));
// serviceWorker.ready never settles if no worker is registered (as in development), so check first.
const registration = async () => ((await navigator.serviceWorker.getRegistration()) ? navigator.serviceWorker.ready : null);

/** state: unsupported | no-worker | denied | off | on */
export function usePush() {
  const [state, setState] = useState('loading');
  const refresh = useCallback(async () => {
    if (!supported()) return setState('unsupported');
    if (Notification.permission === 'denied') return setState('denied');
    const reg = await registration();
    if (!reg) return setState('no-worker');
    return setState((await reg.pushManager.getSubscription()) ? 'on' : 'off');
  }, []);
  useEffect(() => { refresh(); }, [refresh]);
  const enable = async () => {
    const { configured, publicKey } = await api.get('/notifications/push');
    if (!configured) throw new Error('Push keys are not set on the server. Run "npm run setup" or see the README.');
    if ((await Notification.requestPermission()) !== 'granted') { await refresh(); throw new Error('Notifications were not allowed. You can change this in your browser settings.'); }
    const reg = await registration();
    const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) });
    const { endpoint, keys } = sub.toJSON();
    try { await api.post('/notifications/push', { endpoint, keys }); } catch (err) { await sub.unsubscribe(); throw err; }
    await refresh();
  };
  const disable = async () => {
    const sub = await (await registration())?.pushManager.getSubscription();
    if (sub) { await api.delete('/notifications/push', { data: { endpoint: sub.endpoint } }); await sub.unsubscribe(); }
    await refresh();
  };
  return { state, enable, disable };
}
