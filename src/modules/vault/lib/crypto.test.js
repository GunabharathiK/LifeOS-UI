import { beforeAll, describe, expect, it, vi } from 'vitest';
import { checkKdf, FLOOR } from './kdf.js';
import * as c from './crypto.js';
import { generatePassword, randomInt, SETS } from './generator.js';
import { findReused, strengthOf } from './strength.js';
import { stretch } from './argon.js';

const PASSWORD = 'correct horse battery staple 9';
const ID = 'a'.repeat(24);
let made; let me;
beforeAll(async () => {
  made = await c.createVault(PASSWORD, { withRecovery: true });
  me = await c.fromPassword(PASSWORD, made.request.master.kdf);
}, 60_000);

describe('key derivation', () => {
  it('is Argon2id: matches a test vector of the reference implementation', () => {
    // argon2-cffi / phc reference: password "password", salt "somesalt", t=2, m=64 MiB, p=1
    const key = stretch({ password: new TextEncoder().encode('password'), salt: new TextEncoder().encode('somesalt'), t: 2, m: 65536, p: 1 });
    expect(Buffer.from(key).toString('hex')).toBe('09316115d5cf24ed5a15a31a3ba326e5cf32edc24702987c02b6566f61913cf7');
  });
  it('never goes below the floor and refuses weaker settings', () => {
    const { kdf } = made.request.master;
    expect(kdf.t).toBeGreaterThanOrEqual(FLOOR.t); expect(kdf.m).toBe(65_536);
    for (const bad of [{ ...kdf, m: 1024 }, { ...kdf, t: 1 }, { ...kdf, t: 1e9 }, { ...kdf, algorithm: 'pbkdf2' }, null]) expect(() => checkKdf(bad)).toThrow(/not safe/);
  });
  it('gives the same proof for the same password, however it was typed', async () => {
    const { kdf, proof } = made.request.master;
    expect(me.proof).toBe(proof);
    const [a, b] = [await c.fromPassword('caf\u00e9 au lait 123', kdf), await c.fromPassword('cafe\u0301 au lait 123', kdf)];
    expect(a.proof).toBe(b.proof); expect(a.proof).not.toBe(proof);
  }, 30_000);
});
describe('encryption', () => {
  const data = { name: 'Bank site', password: 'p@ss "quoted" \u20b9 \ud83d\udd12' };
  it('opens what it sealed, and uses a new salt and nonce every time', async () => {
    const [a, b] = [await c.sealRecord(made.key, 'login', ID, data), await c.sealRecord(made.key, 'login', ID, data)];
    expect(await c.openRecord(made.key, 'login', ID, a)).toEqual(data);
    expect([a.salt === b.salt, a.iv === b.iv, a.ct === b.ct]).toEqual([false, false, false]);
    expect([c.fromBase64(a.salt).length, c.fromBase64(a.iv).length]).toEqual([32, 12]);
  });
  it('hides the exact length', async () => {
    const size = async (n) => (await c.sealRecord(made.key, 'note', ID, { t: 'x'.repeat(n) })).ct.length;
    expect(await size(1)).toBe(await size(200));
  });
  it('detects any change, and a blob moved to another record or type', async () => {
    const blob = await c.sealRecord(made.key, 'login', ID, data);
    const flip = (s) => { const b = c.fromBase64(s); b[0] ^= 1; return c.toBase64(b); };
    for (const k of ['ct', 'iv', 'salt']) await expect(c.openRecord(made.key, 'login', ID, { ...blob, [k]: flip(blob[k]) })).rejects.toThrow();
    await expect(c.openRecord(made.key, 'login', 'b'.repeat(24), blob)).rejects.toThrow();
    await expect(c.openRecord(made.key, 'bank', ID, blob)).rejects.toThrow();
  });
  it('unlocks with the right password only', async () => {
    const { keys, kdf } = made.request.master;
    const key = await c.openVaultKey(me, keys.vault);
    expect(await c.openRecord(key, 'login', ID, await c.sealRecord(made.key, 'login', ID, data))).toEqual(data);
    await expect(c.openVaultKey(await c.fromPassword('wrong password here', kdf), keys.vault)).rejects.toThrow();
  });
  it('keeps the vault key out of reach of scripts', async () => {
    expect(made.key.extractable).toBe(false);
    await expect(crypto.subtle.exportKey('raw', made.key)).rejects.toThrow();
  });
  it("can't open an ATM PIN with the key of an unlocked vault", async () => {
    const { pin, vault } = await c.openBothKeys(me, made.request.master.keys);
    const blob = await c.sealPin(pin, ID, '4821');
    expect(await c.openPin(pin, ID, blob)).toBe('4821');
    await expect(c.openPin(vault, ID, blob)).rejects.toThrow();
    await expect(c.openPin(made.key, ID, blob)).rejects.toThrow();
    await expect(c.openVaultKey(me, made.request.master.keys.pin)).rejects.toThrow();
  });
  it('sends nothing secret in the set-up request', () => {
    const sent = JSON.stringify(made.request);
    expect(sent).not.toContain(PASSWORD); expect(sent).not.toContain(made.recoveryKey); expect(sent).not.toContain(made.recoveryKey.replaceAll('-', ''));
  });
});
describe('fingerprint unlock', () => {
  it('opens the vault but not the PIN key, only with the same secret, and wipes the secret', async () => {
    const secret = c.randomBytes(32); const again = secret.slice(); const { keys } = made.request.master;
    const phone = await c.fromDevice(secret); const wrapped = await c.wrapForDevice(me, keys, phone);
    expect(secret.every((b) => b === 0)).toBe(true); expect(phone.proof).not.toBe(me.proof); expect(phone.base.extractable).toBe(false);
    const key = await c.openVaultKey(await c.fromDevice(again), wrapped);
    expect(await c.openRecord(key, 'note', ID, await c.sealRecord(made.key, 'note', ID, 'x'))).toBe('x');
    await expect(c.openVaultKey(await c.fromDevice(c.randomBytes(32)), wrapped)).rejects.toThrow();
    await expect(c.openPin(key, ID, await c.sealPin((await c.openBothKeys(me, keys)).pin, ID, '4821'))).rejects.toThrow();
  });
});
describe('changing the password and recovery', () => {
  it('opens old records after a password change', async () => {
    const blob = await c.sealRecord(made.key, 'note', ID, { title: 'old' });
    const { master } = await c.rewrapForPassword(me, made.request.master.keys, 'a completely new phrase 7');
    expect(master.kdf.salt).not.toBe(made.request.master.kdf.salt);
    const next = await c.fromPassword('a completely new phrase 7', master.kdf);
    expect(await c.openRecord(await c.openVaultKey(next, master.keys.vault), 'note', ID, blob)).toEqual({ title: 'old' });
  }, 30_000);
  it('recovers with the recovery key, typed loosely', async () => {
    expect(made.recoveryKey).toMatch(/^([0-9A-HJKMNP-TV-Z]{4}-){7}[0-9A-HJKMNP-TV-Z]{4}$/);
    const who = await c.fromRecoveryKey(` ${made.recoveryKey.toLowerCase().replaceAll('-', ' ').replaceAll('0', 'o').replaceAll('1', 'l')} `);
    expect(who.proof).toBe(made.request.recovery.proof);
    const keys = await c.openBothKeys(who, made.request.recovery.keys);
    expect(await c.openRecord(keys.vault, 'note', ID, await c.sealRecord(made.key, 'note', ID, 'x'))).toBe('x');
    expect(() => c.parseRecoveryKey('too short')).toThrow(/32/);
  });
});
describe('password generator', () => {
  it('uses every chosen set and nothing else', () => {
    for (let i = 0; i < 200; i++) {
      const p = generatePassword({ length: 8, upper: true, lower: false, numbers: true, symbols: false });
      expect(p).toMatch(/^[A-Z0-9]{8}$/); expect(p).toMatch(/[A-Z]/); expect(p).toMatch(/\d/);
    }
    expect(generatePassword({ length: 64, upper: true, lower: true, numbers: true, symbols: true })).toHaveLength(64);
    expect(generatePassword({ length: 20 })).toBe('');
    expect(new Set(Object.values(SETS).join('')).size).toBe(Object.values(SETS).join('').length);
  });
  it('draws evenly and never from Math.random', () => {
    const spy = vi.spyOn(Math, 'random'); const counts = Array(10).fill(0);
    for (let i = 0; i < 20_000; i++) counts[randomInt(10)]++;
    for (const n of counts) expect(Math.abs(n - 2000)).toBeLessThan(300);
    expect(spy).not.toHaveBeenCalled();
  });
});
describe('password health', () => {
  it('rates strength and finds reuse', () => {
    expect(strengthOf('password123').score).toBeLessThan(2); expect(strengthOf(generatePassword({ length: 20, lower: true, numbers: true })).score).toBe(4); expect(strengthOf('')).toBeNull();
    const login = (id, password) => ({ id, type: 'login', data: { name: id, password } });
    expect([...findReused([login('a', 'x'), login('b', 'x'), login('c', 'y'), login('d', '')])]).toEqual([['a', ['b']], ['b', ['a']]]);
  });
});
