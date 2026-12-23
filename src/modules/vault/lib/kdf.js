import { stretch } from './argon.js';

/** 64 MiB and 3 passes: the memory-constrained recommendation of RFC 9106, and above the OWASP minimum. */
export const FLOOR = { t: 3, m: 65_536, p: 1 };
const CEILING = { t: 20, m: 1_048_576, p: 4 };
const TARGET_MS = 1000;

/** The parameters come from the server or a backup file, so weak or absurd ones are refused. */
export function checkKdf(kdf) {
  const ok = kdf?.algorithm === 'argon2id' && Object.keys(FLOOR).every((k) => Number.isInteger(kdf[k]) && kdf[k] >= FLOOR[k] && kdf[k] <= CEILING[k]);
  if (!ok) throw new Error('The key settings are not safe to use, so the vault was not opened.');
}
/** The same password typed on another keyboard can arrive as different bytes, so it is normalised first. */
const toBytes = (password) => new TextEncoder().encode(password.normalize('NFKC'));

export function derive(password, salt, { t, m, p }) {
  const job = { password: toBytes(password), salt, t, m, p };
  if (typeof Worker === 'undefined') return Promise.resolve(stretch(job));
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./kdf-worker.js', import.meta.url), { type: 'module' });
    const finish = (fn, value) => { worker.terminate(); job.password.fill(0); fn(value); };
    worker.onmessage = (e) => finish(resolve, e.data);
    worker.onerror = () => finish(reject, new Error('Could not prepare the vault key. Close some tabs and try again.'));
    worker.postMessage(job);
  });
}
/** Picks as many passes as this device does in about a second, never fewer than the floor. */
export async function calibrate() {
  const probe = { ...FLOOR, t: 1 };
  const start = performance.now();
  await derive('calibration', new Uint8Array(32), probe);
  const passes = Math.round(TARGET_MS / Math.max(1, performance.now() - start));
  return { algorithm: 'argon2id', m: FLOOR.m, p: FLOOR.p, t: Math.min(10, Math.max(FLOOR.t, passes)) };
}
