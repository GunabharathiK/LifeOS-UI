import { base64URLStringToBuffer, platformAuthenticatorIsAvailable, startAuthentication, startRegistration } from '@simplewebauthn/browser';
import { api } from '../../shared/lib/api.js';

/** Fingerprint and face login. The check happens on the device; only a signed answer is sent. */
export const canUseBiometrics = () => platformAuthenticatorIsAvailable().catch(() => false);
const explain = (err, messages) => { throw messages[err.name] ? new Error(messages[err.name]) : err; };

export async function biometricLogin() {
  const optionsJSON = await api.post('/auth/passkeys/login/start');
  const response = await startAuthentication({ optionsJSON }).catch((err) => explain(err, { NotAllowedError: 'Fingerprint or face check was cancelled. Try again, or use your password.' }));
  return (await api.post('/auth/passkeys/login', { response })).user;
}
export async function addThisDevice({ name, password }) {
  const optionsJSON = await api.post('/auth/passkeys/start', { password });
  const response = await startRegistration({ optionsJSON }).catch((err) => explain(err, {
    NotAllowedError: 'Fingerprint or face check was cancelled. Try again.', InvalidStateError: 'This device is already added.',
  }));
  return api.post('/auth/passkeys', { name, response });
}
let waiting = null;
/**
 * A 32-byte secret that this device's passkey gives only after a fingerprint or face check, and always the same for one salt.
 * It is used for encryption in this browser, so the answer is never sent anywhere.
 */
export async function deviceSecret({ salt, credentialId }) {
  waiting?.abort(); const mine = new AbortController(); waiting = mine;
  try {
    const credential = await navigator.credentials.get({ signal: mine.signal, publicKey: {
      challenge: crypto.getRandomValues(new Uint8Array(32)), userVerification: 'required', timeout: 60_000, hints: ['client-device'], extensions: { prf: { eval: { first: salt } } },
      ...(credentialId && { allowCredentials: [{ type: 'public-key', id: base64URLStringToBuffer(credentialId), transports: ['internal'] }] }),
    } });
    const secret = credential.getClientExtensionResults().prf?.results?.first;
    if (!secret) throw new Error("This phone or browser can't open the vault with a fingerprint. Update it, or keep using your master password.");
    return { credentialId: credential.id, secret: new Uint8Array(secret) };
  } catch (err) { return explain(err, { NotAllowedError: 'Fingerprint or face check was cancelled. Try again, or use your master password.' }); }
  finally { if (waiting === mine) waiting = null; }
}
export function deviceName(ua = navigator.userAgent) {
  const known = [[/iPhone/, 'iPhone'], [/iPad/, 'iPad'], [/Android/, 'Android phone'], [/Windows/, 'Windows PC'], [/Macintosh/, 'Mac']];
  return known.find(([re]) => re.test(ua))?.[1] ?? 'This device';
}
