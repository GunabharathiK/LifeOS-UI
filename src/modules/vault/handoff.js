/**
 * Login screenshots on their way to the vault, held in memory only while the person unlocks it.
 * An item is { file, onSaved?, onDecline? }: what to do once the login is stored, or if the picture isn't a login after all.
 */
const KEEP_MS = 10 * 60_000;
let waiting = []; let next = 1;
export function sendLogins(items) { waiting = [...waiting, ...items.map((item) => { const id = `handoff-${next}`; next += 1; return { ...item, id, until: Date.now() + KEEP_MS }; })]; }
export function waitingLogins() { waiting = waiting.filter((i) => i.until > Date.now()); return waiting; }
export function dropLogin(id) { waiting = waiting.filter((i) => i.id !== id); }
