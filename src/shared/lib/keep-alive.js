import { apiUrl } from './api.js';

const INTERVAL_MS = 5 * 60 * 1000;
let timer = null;

/** Pings the API once every 5 minutes to keep it awake. */
export function setupKeepAlive() {
  if (timer) return;
  const ping = () => {
    fetch(apiUrl('/health'), { method: 'GET', mode: 'no-cors', cache: 'no-store' }).catch(() => {});
  };
  timer = setInterval(ping, INTERVAL_MS);
}
