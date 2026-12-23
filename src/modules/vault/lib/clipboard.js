const CLEAR_AFTER = 30_000;
let timer = null;
let pending = false;

async function clear() {
  if (!pending) return;
  // Browsers let a page write to the clipboard only while it has focus, so otherwise wait for the next focus.
  if (!document.hasFocus()) { window.addEventListener('focus', clear, { once: true }); return; }
  pending = false; clearTimeout(timer);
  await navigator.clipboard.writeText('').catch(() => {});
}
/** Copies, then empties the clipboard after 30 seconds if the value is secret. */
export async function copyText(value, { secret = false } = {}) {
  await navigator.clipboard.writeText(value);
  clearTimeout(timer); pending = secret;
  if (secret) timer = setTimeout(clear, CLEAR_AFTER);
}
export const clearCopied = clear;
