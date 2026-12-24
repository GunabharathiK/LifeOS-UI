import { calibrate, checkKdf, derive } from './kdf.js';

/*
 * master password -> Argon2id -> base key -> HKDF -> proof (sent to the server) and wrapping keys (never leave this file)
 * fingerprint -> passkey secret -> HKDF -> its own proof and a wrapping key for the vault key only
 * vault key: random, opens every record, held as a non-extractable key while unlocked
 * pin key:   random, opens ATM PINs only, unwrapped for one operation at a time after the master password is typed again
 * Every encryption uses a new salt (so a new AES key) and a new nonce. The context string is authenticated,
 * so a blob moved to another record or purpose fails to open.
 */
const text = new TextEncoder();
const PAD = 256;
export const randomBytes = (n) => crypto.getRandomValues(new Uint8Array(n));
export const newId = () => Array.from(randomBytes(12), (b) => b.toString(16).padStart(2, '0')).join('');
export const toBase64 = (bytes) => { let s = ''; for (const b of bytes) s += String.fromCharCode(b); return btoa(s); };
export const fromBase64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
/** Web Crypto exists only on HTTPS and localhost. */
export const isSupported = () => !!globalThis.crypto?.subtle;

const context = (...parts) => text.encode(['lifeos-vault', 'v1', ...parts].join('/'));
const recordContext = (type, id) => ['record', type, id];
const pinContext = (id) => ['pin', id];
const baseKey = (bytes) => crypto.subtle.importKey('raw', bytes, 'HKDF', false, ['deriveKey', 'deriveBits']);
const aesKey = (base, salt, info) => crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt, info }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);

async function encrypt(base, where, bytes) {
  const info = context(...where); const salt = randomBytes(32); const iv = randomBytes(12);
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: info }, await aesKey(base, salt, info), bytes);
  return { v: 1, salt: toBase64(salt), iv: toBase64(iv), ct: toBase64(new Uint8Array(ct)) };
}
async function decrypt(base, where, blob) {
  if (blob?.v !== 1) throw new Error('Unknown encryption version');
  const info = context(...where);
  return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromBase64(blob.iv), additionalData: info }, await aesKey(base, fromBase64(blob.salt), info), fromBase64(blob.ct)));
}
/** Trailing spaces, which JSON ignores, hide the exact length of what is inside. */
const pack = (value) => { const b = text.encode(JSON.stringify(value)); const out = new Uint8Array(Math.ceil(b.length / PAD) * PAD).fill(32); out.set(b); return out; };
const unpack = (bytes) => JSON.parse(new TextDecoder().decode(bytes));

export const sealRecord = async (key, type, id, data) => encrypt(key, recordContext(type, id), pack(data));
export const openRecord = async (key, type, id, blob) => unpack(await decrypt(key, recordContext(type, id), blob));
export const sealCategory = (key, id, data) => encrypt(key, ['category', id], pack(data));
export const openCategory = async (key, id, blob) => unpack(await decrypt(key, ['category', id], blob));
export const sealPin = (pinKey, id, pin) => encrypt(pinKey, pinContext(id), pack(pin));
export const openPin = async (pinKey, id, blob) => unpack(await decrypt(pinKey, pinContext(id), blob));

const proofOf = async (base) => toBase64(new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(32), info: context('proof') }, base, 256)));
const wrap = async (base, method, raw) => ({ vault: await encrypt(base, ['key', method, 'vault'], raw.vault), pin: await encrypt(base, ['key', method, 'pin'], raw.pin) });
/** Runs fn with raw key bytes, then overwrites them. */
async function withRaw(raw, fn) { try { return await fn(raw); } finally { Object.values(raw).forEach((b) => b.fill(0)); } }
const unwrapBoth = async (base, method, keys) => ({ vault: await decrypt(base, ['key', method, 'vault'], keys.vault), pin: await decrypt(base, ['key', method, 'pin'], keys.pin) });

/** Turns what the person typed into { method, base, proof }. `base` never leaves the browser. */
export async function fromPassword(password, kdf) {
  checkKdf(kdf);
  const bytes = await derive(password, fromBase64(kdf.salt), kdf);
  const base = await baseKey(bytes); bytes.fill(0);
  return { method: 'master', base, proof: await proofOf(base) };
}
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'; // Crockford base32: no I, L, O or U
export function parseRecoveryKey(input) {
  const s = input.toUpperCase().replace(/[\s-]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
  if (!/^[0-9A-HJKMNP-TV-Z]{32}$/.test(s)) throw new Error('A recovery key has 32 letters and numbers');
  const out = new Uint8Array(20); let bits = 0; let value = 0; let at = 0;
  for (const c of s) { value = (value << 5) | ALPHABET.indexOf(c); bits += 5; if (bits >= 8) { bits -= 8; out[at++] = (value >> bits) & 255; value &= (1 << bits) - 1; } }
  return out;
}
function formatRecoveryKey(bytes) {
  let s = ''; let bits = 0; let value = 0;
  for (const b of bytes) { value = (value << 8) | b; bits += 8; while (bits >= 5) { bits -= 5; s += ALPHABET[(value >> bits) & 31]; value &= (1 << bits) - 1; } }
  return s.match(/.{4}/g).join('-');
}
/** 160 random bits need no stretching. */
export async function fromRecoveryKey(input) {
  const base = await baseKey(parseRecoveryKey(input));
  return { method: 'recovery', base, proof: await proofOf(base) };
}

/** The secret a passkey gives after a fingerprint check. It is already 256 random bits. The bytes are wiped here. */
export async function fromDevice(secret) {
  const base = await baseKey(secret); secret.fill(0);
  return { method: 'device', base, proof: await proofOf(base) };
}
/** Wraps the vault key for a fingerprint. The PIN key is left out on purpose. */
export async function wrapForDevice(master, keys, device) {
  const raw = await decrypt(master.base, ['key', master.method, 'vault'], keys.vault);
  try { return await encrypt(device.base, ['key', 'device', 'vault'], raw); } finally { raw.fill(0); }
}

async function masterFor(password, raw) {
  const kdf = { ...(await calibrate()), salt: toBase64(randomBytes(32)) };
  const { base, proof } = await fromPassword(password, kdf);
  return { kdf, proof, keys: await wrap(base, 'master', raw) };
}
async function recoveryFor(raw) {
  const recoveryKey = formatRecoveryKey(randomBytes(20));
  const { base, proof } = await fromRecoveryKey(recoveryKey);
  return { recoveryKey, recovery: { proof, keys: await wrap(base, 'recovery', raw) } };
}
/** A new vault: `request` goes to the server, `key` and `recoveryKey` stay here. */
export const createVault = (password, { withRecovery }) => withRaw({ vault: randomBytes(32), pin: randomBytes(32) }, async (raw) => {
  const master = await masterFor(password, raw);
  const { recoveryKey = null, recovery = null } = withRecovery ? await recoveryFor(raw) : {};
  return { request: { master, recovery }, key: await baseKey(raw.vault), recoveryKey };
});
export async function openVaultKey({ base, method }, blob) {
  const raw = await decrypt(base, ['key', method, 'vault'], blob);
  const key = await baseKey(raw); raw.fill(0);
  return key;
}
export const openBothKeys = async ({ base, method }, keys) => withRaw(await unwrapBoth(base, method, keys), async (raw) => ({ vault: await baseKey(raw.vault), pin: await baseKey(raw.pin) }));
/** Wraps the same vault keys under a new password, so records don't have to be encrypted again. */
export const rewrapForPassword = async ({ base, method }, keys, password) => withRaw(await unwrapBoth(base, method, keys), async (raw) => ({ master: await masterFor(password, raw), key: await baseKey(raw.vault) }));
export const rewrapForRecovery = async ({ base, method }, keys) => withRaw(await unwrapBoth(base, method, keys), recoveryFor);
