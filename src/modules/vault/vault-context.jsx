import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api, apiUrl } from '../../shared/lib/api.js';
import { deviceName, deviceSecret } from '../auth/index.js';
import * as crypt from './lib/crypto.js';
import { enabledHere, thisDevice } from './lib/this-device.js';
import { inBatches, parseBackup, reencrypt } from './lib/backup.js';
import { clearCopied } from './lib/clipboard.js';

/*
 * The unlocked vault lives in this component's memory and nowhere else. React Query is not used here on purpose:
 * its caches keep data and form values for minutes after a screen closes.
 * Leaving the vault unmounts this component, which locks it.
 */
const VaultContext = createContext(null);
export const useVault = () => useContext(VaultContext);
const CHANNEL = 'lifeos-vault';
const NOTICES = { inactivity: 'Locked because you were away.', expired: 'Your vault session ended. Unlock it again.', manual: 'Vault locked.' };

const send = (method, url, body, token) => api.request({ method, url: `/vault${url}`, data: body, headers: token ? { 'X-Vault-Token': token } : {} });
const byNewest = (a, b) => (a.updatedAt < b.updatedAt ? 1 : -1);

export function VaultProvider({ children }) {
  const [status, setStatus] = useState('loading'); // loading | error | unsupported | setup | locked | unlocked
  const [error, setError] = useState(null);
  const [info, setInfo] = useState(null);
  const [data, setData] = useState(null);
  const [notice, setNotice] = useState(null);
  const [newRecoveryKey, setNewRecoveryKey] = useState(null);
  const session = useRef(null); // { token, key }
  const mounted = useRef(false);

  const load = useCallback(async () => {
    if (!crypt.isSupported()) { setStatus('unsupported'); return; }
    setStatus('loading');
    try { const next = await send('GET', ''); setInfo(next); setStatus(next.initialized ? 'locked' : 'setup'); }
    catch (err) { setError(err); setStatus('error'); }
  }, []);

  /** Forgets keys and decrypted data at once; telling the server comes second and may fail. */
  const lock = useCallback((reason = 'manual', { leavingPage } = {}) => {
    const s = session.current;
    if (!s) return;
    session.current = null;
    setData(null); setNewRecoveryKey(null); setNotice(NOTICES[reason] ?? null); setStatus('locked');
    clearCopied();
    if (reason === 'expired') return;
    if (leavingPage) {
      fetch(apiUrl('/vault/lock'), { method: 'POST', keepalive: true, credentials: 'include', headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'mlo', 'X-Vault-Token': s.token }, body: JSON.stringify({ reason }) }).catch(() => {});
    } else send('POST', '/lock', { reason }, s.token).catch(() => {});
  }, []);

  useEffect(() => {
    mounted.current = true;
    load();
    const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(CHANNEL);
    if (channel) channel.onmessage = () => lock('manual');
    // Also covers the back/forward cache, which could otherwise bring an open vault back.
    const leave = () => lock('left', { leavingPage: true });
    window.addEventListener('pagehide', leave);
    return () => { mounted.current = false; channel?.close(); window.removeEventListener('pagehide', leave); lock('left'); };
  }, [load, lock]);
  const lockEverywhere = useCallback(() => {
    lock('manual');
    if (typeof BroadcastChannel !== 'undefined') { const c = new BroadcastChannel(CHANNEL); c.postMessage('lock'); c.close(); }
  }, [lock]);

  // Compares clock times instead of trusting one timer, because timers pause while a computer sleeps.
  const minutes = info?.autoLockMinutes;
  useEffect(() => {
    if (status !== 'unlocked') return undefined;
    let last = Date.now();
    const check = () => { if (Date.now() - last < minutes * 60_000) return true; lock('inactivity'); return false; };
    const active = () => { if (check()) last = Date.now(); };
    const events = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart'];
    events.forEach((e) => window.addEventListener(e, active, { passive: true, capture: true }));
    document.addEventListener('visibilitychange', check);
    const timer = setInterval(check, 2000);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', check); events.forEach((e) => window.removeEventListener(e, active, { capture: true })); };
  }, [status, minutes, lock]);

  const actions = useMemo(() => {
    /** A request with the vault token. If the vault was locked meanwhile, results are dropped. */
    const call = async (method, url, body) => {
      const s = session.current;
      if (!s) throw new Error('The vault is locked');
      try { return await send(method, url, body, s.token); }
      catch (err) { if (err.status === 423 && session.current === s) lock('expired'); throw err; }
    };
    const update = (s, fn) => { if (session.current === s) setData(fn); };
    const put = (s, record) => update(s, (d) => ({ ...d, records: [record, ...d.records.filter((r) => r.id !== record.id)].sort(byNewest) }));
    const setMeta = (s, { id, payload: _, ...meta }) => update(s, (d) => ({ ...d, records: d.records.map((r) => (r.id === id ? { ...r, ...meta } : r)) }));

    async function fetchAll({ token, key }) {
      const { records, categories } = await send('GET', '/records', undefined, token);
      const open = (fn) => async ({ payload, ...meta }) => { try { return { ...meta, data: await fn(meta, payload) }; } catch { return { ...meta, data: null }; } };
      return {
        records: await Promise.all(records.map(open((m, p) => crypt.openRecord(key, m.type, m.id, p)))),
        categories: (await Promise.all(categories.map(open((m, p) => crypt.openCategory(key, m.id, p))))).filter((c) => c.data),
      };
    }
    async function enter(next, all) {
      const loaded = all ?? await fetchAll(next);
      if (!mounted.current) { send('POST', '/lock', { reason: 'left' }, next.token).catch(() => {}); return; }
      session.current = next; setData(loaded); setNotice(null); setStatus('unlocked');
    }
    const refreshInfo = async () => { const next = await send('GET', ''); setInfo(next); return next; };
    const fromMaster = async (password) => crypt.fromPassword(password, (await refreshInfo()).kdf);
    const verify = async (who) => (await send('POST', '/verify', { method: who.method, proof: who.proof })).keys;
    /** Checks the master password again and returns both keys for one operation. */
    const freshKeys = async (password) => { const who = await fromMaster(password); return crypt.openBothKeys(who, await verify(who)); };

    return {
      retry: load, lock: lockEverywhere,
      async setup({ password, withRecovery }) {
        const { request, key, recoveryKey } = await crypt.createVault(password, { withRecovery });
        const { token } = await send('POST', '/setup', { ...request, autoLockMinutes: 5 });
        await refreshInfo(); await enter({ token, key }, { records: [], categories: [] });
        setNewRecoveryKey(recoveryKey);
      },
      async unlock(password) {
        const who = await fromMaster(password);
        const { token, key } = await send('POST', '/unlock', { proof: who.proof });
        await enter({ token, key: await crypt.openVaultKey(who, key) });
      },
      /** The check comes first: browsers want it right after a tap. */
      async unlockWithFingerprint(device) {
        const { credentialId, secret } = await deviceSecret({ salt: crypt.fromBase64(device.salt), credentialId: device.credentialId });
        const who = await crypt.fromDevice(secret);
        const { token, key } = await send('POST', '/unlock', { proof: who.proof, credentialId });
        await enter({ token, key: await crypt.openVaultKey(who, key) });
      },
      async addFingerprint(password) {
        const salt = crypt.randomBytes(32);
        const { credentialId, secret } = await deviceSecret({ salt });
        const who = await crypt.fromDevice(secret); const master = await fromMaster(password);
        const key = await crypt.wrapForDevice(master, await verify(master), who);
        await call('PUT', '/devices', { proof: master.proof, device: { credentialId, name: deviceName(), salt: crypt.toBase64(salt), proof: who.proof, key } });
        thisDevice.set(credentialId); await refreshInfo();
      },
      async removeFingerprint(credentialId) {
        await call('DELETE', '/devices', { credentialId });
        if (thisDevice.get() === credentialId) thisDevice.set(null);
        await refreshInfo();
      },
      /** `using` is the current master password, or the recovery key when `method` says so. */
      async changePassword({ method = 'master', using, next }) {
        const who = method === 'recovery' ? await crypt.fromRecoveryKey(using) : await fromMaster(using);
        const { master, key } = await crypt.rewrapForPassword(who, await verify(who), next);
        const { token } = await send('PUT', '/master', { method, proof: who.proof, master });
        await refreshInfo(); await enter({ token, key });
      },
      async setRecovery(password, on) {
        const who = await fromMaster(password);
        const { recoveryKey = null, recovery = null } = on ? await crypt.rewrapForRecovery(who, await verify(who)) : {};
        await call('PUT', '/recovery', { proof: who.proof, recovery });
        await refreshInfo(); setNewRecoveryKey(recoveryKey);
      },
      recoveryKeySaved: () => setNewRecoveryKey(null),
      async setAutoLock(autoLockMinutes) { await call('PATCH', '/settings', { autoLockMinutes }); setInfo((i) => ({ ...i, autoLockMinutes })); },
      async erase(password) { await send('POST', '/erase', { password }); session.current = null; setData(null); setNotice(null); await load(); },
      history: () => call('GET', '/audit'),

      /** pin: { value, password } saves a new ATM PIN, { remove: true } deletes it, undefined keeps what is there. */
      async saveRecord(type, current, values, pin) {
        const s = session.current; const id = current?.id ?? crypt.newId(); const next = { ...values };
        if (type === 'bank') {
          next.pin = pin?.remove ? null : current?.data.pin ?? null;
          if (pin?.value) next.pin = await crypt.sealPin((await freshKeys(pin.password)).pin, id, pin.value);
        }
        const payload = await crypt.sealRecord(s.key, type, id, next);
        const { payload: _, ...meta } = current ? await call('PUT', `/records/${id}`, { payload, revision: current.revision }) : await call('POST', '/records', { id, type, payload, favorite: false });
        put(s, { ...meta, data: next });
      },
      async removeRecord(id) { const s = session.current; await call('DELETE', `/records/${id}`); update(s, (d) => ({ ...d, records: d.records.filter((r) => r.id !== id) })); },
      async setFavorite(id, favorite) { const s = session.current; setMeta(s, await call('PUT', `/records/${id}/favorite`, { favorite })); },
      async markAccessed(id) { const s = session.current; try { setMeta(s, await call('POST', `/records/${id}/access`)); } catch { /* only feeds "recently opened" */ } },
      async revealPin(record, password) { return crypt.openPin((await freshKeys(password)).pin, record.id, record.data.pin); },

      async saveCategory(id, values) {
        const s = session.current; const key = id ?? crypt.newId(); const payload = await crypt.sealCategory(s.key, key, values);
        const { payload: _, ...meta } = id ? await call('PUT', `/categories/${id}`, { payload }) : await call('POST', '/categories', { id: key, payload });
        const saved = { ...meta, data: values };
        update(s, (d) => ({ ...d, categories: id ? d.categories.map((c) => (c.id === id ? saved : c)) : [...d.categories, saved] }));
      },
      async removeCategory(id) { const s = session.current; await call('DELETE', `/categories/${id}`); update(s, (d) => ({ ...d, categories: d.categories.filter((c) => c.id !== id) })); },

      async backup(password) { return call('POST', '/backup', { proof: (await fromMaster(password)).proof }); },
      async restore({ text, filePassword, password, replace }, existing) {
        const s = session.current; const file = parseBackup(text);
        const who = await crypt.fromPassword(filePassword, file.kdf);
        let from;
        try { from = await crypt.openBothKeys(who, file.keys); } catch { throw new Error('That password does not open this backup'); }
        const to = await freshKeys(password);
        const result = await reencrypt(file, from, to, { skip: new Set(replace ? [] : existing) });
        const batches = inBatches(result);
        for (const [i, batch] of batches.entries()) await call('POST', '/restore', { ...batch, replace, total: i === batches.length - 1 ? result.records.length : null });
        const loaded = await fetchAll(s); update(s, () => loaded);
        return { restored: result.records.length, damaged: result.damaged, skipped: file.records.length + file.categories.length - result.records.length - result.categories.length - result.damaged };
      },
    };
  }, [load, lock, lockEverywhere]);

  const value = useMemo(() => ({ status, error, info, notice, newRecoveryKey, fingerprint: enabledHere(info), records: data?.records ?? [], categories: data?.categories ?? [], ...actions }), [status, error, info, notice, newRecoveryKey, data, actions]);
  return <VaultContext.Provider value={value}>{children}</VaultContext.Provider>;
}
