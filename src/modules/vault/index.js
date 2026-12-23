// What other modules may use. Nothing here gives access to what the vault holds.
export { sendLogins } from './handoff.js';
export { looksLikeLogin } from './lib/login-text.js';
/** Whether a picture shows a username and password. Decided in this browser, so it can be asked before anything is uploaded. */
export async function isLoginPicture(file) {
  if (!file.type.startsWith('image/')) return false;
  try { return await (await import('./lib/read-login.js')).detectLogin(file); } catch { return false; }
}
