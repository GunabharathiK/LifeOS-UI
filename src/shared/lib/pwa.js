import { useSyncExternalStore } from 'react';
import { toast } from 'sonner';

let prompt = null;
const listeners = new Set();
const set = (p) => { prompt = p; listeners.forEach((l) => l()); };

export function setupPwa() {
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); set(e); });
  window.addEventListener('appinstalled', () => set(null));
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  window.addEventListener('load', async () => {
    const reg = await navigator.serviceWorker.register('/sw.js').catch(() => null);
    if (!reg) return;
    let reloading = false;
    const offer = (worker) => toast('A new version is ready', { duration: Infinity, action: { label: 'Update', onClick: () => {
      navigator.serviceWorker.addEventListener('controllerchange', () => { if (!reloading) { reloading = true; window.location.reload(); } });
      worker.postMessage({ type: 'SKIP_WAITING' });
    } } });
    if (reg.waiting && navigator.serviceWorker.controller) offer(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const w = reg.installing;
      w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) offer(w); });
    });
  });
}
/** Returns a function that shows the browser's install prompt, or null when it isn't available. */
export function useInstall() {
  const p = useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => prompt);
  return p ? async () => { await p.prompt(); set(null); } : null;
}
