import { platformAuthenticatorIsAvailable, startAuthentication, startRegistration } from '@simplewebauthn/browser';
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
export function deviceName(ua = navigator.userAgent) {
  const known = [[/iPhone/, 'iPhone'], [/iPad/, 'iPad'], [/Android/, 'Android phone'], [/Windows/, 'Windows PC'], [/Macintosh/, 'Mac']];
  return known.find(([re]) => re.test(ua))?.[1] ?? 'This device';
}
