// Which passkey on this device opens the vault. Only its public id is kept, so the lock screen knows to offer it.
const KEY = 'vault-fingerprint';
export const thisDevice = {
  get: () => { try { return localStorage.getItem(KEY); } catch { return null; } },
  set: (id) => { try { if (id) localStorage.setItem(KEY, id); else localStorage.removeItem(KEY); } catch { /* private mode */ } },
};
/** The entry of this device, if fingerprint unlock is on here. */
export const enabledHere = (info) => info?.devices?.find((d) => d.credentialId === thisDevice.get()) ?? null;
