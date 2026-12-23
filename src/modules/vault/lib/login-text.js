/** Finds a username, an email and a password in the text of a login screenshot. Pure text work: nothing is kept or sent. */
const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/;
const LABELS = [
  ['password', /^(?:(?:new|current|your|database|db|account|temporary|user)\s+)?(?:password|passwd|passcode|pwd|pass)\b/i],
  ['email', /^(?:(?:your|account|login)\s+)?e-?mail(?:\s+(?:address|id))?\b/i],
  ['username', /^(?:(?:your|account|login|database|db)\s+)?(?:user\s?name|user\s?id|login\s?id|login\s?name|user|login)\b/i],
];
// Words around the boxes on a sign-in page. A line made only of these is never a value.
const PAGE_WORDS = new Set('a account add address and app authentication autogenerate back built-in button cancel change close confirm continue copy create credentials database delete details edit email enter forgot generate hide in id is log login method me name new next of ok or out password please privileges remember required reset role save secure security show sign signin signup submit the to up update user username view with your'.split(' '));
const isPageText = (s) => s.toLowerCase().split(/[\s:*?.,!()]+/).filter(Boolean).every((w) => PAGE_WORDS.has(w));
/** The edges of an input box are sometimes read as a bar or bracket standing apart from the text. */
const clean = (s) => s.replace(/^[|[\]¦{}—_\s]+\s/, '').replace(/\s[|[\]¦{}—_\s]+$/, '').trim();

function labelled(line) {
  for (const [field, re] of LABELS) {
    const m = re.exec(line);
    if (!m) continue;
    const rest = line.slice(m[0].length); const value = clean(rest.replace(/^\s*\*?\s*[:=]?\s*/, ''));
    if (!value) return { field };
    // "Password: abc" or a wide gap means a value follows. "Password Authentication" is only a heading.
    if (/^\s*\*?\s*[:=]|^\s{2,}/.test(rest) && !isPageText(value)) return { field, value };
    return isPageText(line) ? { heading: true } : null;
  }
  return null;
}
export function findLogin(text) {
  const out = { username: '', email: '', password: '' }; const loose = []; let waiting = null;
  for (const line of text.split('\n').map(clean).filter(Boolean)) {
    const l = labelled(line);
    if (l?.heading) { waiting = null; continue; }
    if (l) { if (l.value && !out[l.field]) { out[l.field] = l.value; waiting = null; } else waiting = l.field; continue; }
    if (isPageText(line)) continue;
    if (waiting && !out[waiting]) { out[waiting] = line; waiting = null; continue; }
    waiting = null;
    if (!/\s/.test(line) && line.length >= 4) loose.push(line);
  }
  // Without labels, the order on the page tells: the name comes first, the password under it.
  if (!out.username && !out.email && loose.length) out.username = loose.shift();
  if (!out.password && loose.length) out.password = loose.shift();
  // An email may stand in either box. It belongs in the email field.
  if (!out.email && EMAIL.test(out.username)) { [out.email] = EMAIL.exec(out.username); out.username = ''; }
  if (out.email) out.email = EMAIL.exec(out.email.replace(/\s/g, ''))?.[0] ?? '';
  out.username = out.username.replace(/\s+/g, ' ');
  return out;
}

// Letters and digits that look alike, side by side with a digit or, for 0, between letters.
const LOOKALIKE = /[lIoO]\d|\d[lIoO]|[a-z]0[a-z]/;
/**
 * Combines several readings of one picture, each as { read, fixed }: before and after the check of 1 against l.
 * The most common value wins. `unsure` names the fields to compare with extra care.
 */
export function agree(readings) {
  const out = { username: '', email: '', password: '', unsure: [] };
  for (const field of ['password', 'username', 'email']) {
    // The check speaks up only when the shape is clear, so one size that shows it corrects the same reading at the others.
    const fixes = new Map(readings.filter(({ read, fixed }) => read[field] && fixed[field] && read[field] !== fixed[field]).map(({ read, fixed }) => [read[field], fixed[field]]));
    const values = readings.map(({ read, fixed }) => fixes.get(read[field]) ?? fixed[field])
      .filter((v) => v && (field === 'password' || v !== out.password)); // a reading that misses the name puts the password there
    const votes = new Map();
    for (const v of values) votes.set(v, (votes.get(v) ?? 0) + 1);
    const [best] = [...votes].sort((a, b) => b[1] - a[1]); // ties keep the order of reading
    if (!best || (best[1] < 2 && field !== 'password')) continue; // seen at one size only: noise
    [out[field]] = best;
    if (votes.size > 1 || best[1] < 2 || fixes.size || LOOKALIKE.test(best[0])) out.unsure.push(field);
  }
  return out;
}

const HAS_PASSWORD = /[ao]ss\s?w[o0]|\bpasswd\b|\bpwd\b/i; // also when the first letter was misread
const HAS_NAME_LABEL = /\buser\s?(?:name|id)\b|\blogin\s?(?:id|name)\b|\be-?mail(?:\s(?:address|id))?\s*[:*]?\s*$/im;
const OTHER_PAPERS = /\b(?:meeting|webinar|interview|invoice|receipt|total|amount|subtotal|gst|wi-?fi)\b|₹|\brs\.?\s?\d/i;
/** Whether text reads like a sign-in form or saved credentials, and not a bill or invitation that mentions a password. */
export function looksLikeLogin(text) {
  const lines = (text ?? '').split('\n').filter((l) => l.trim());
  if (!HAS_PASSWORD.test(text ?? '') || OTHER_PAPERS.test(text) || lines.length > 40) return false;
  if (HAS_NAME_LABEL.test(text)) return true;
  const { username, email, password } = findLogin(text);
  return lines.length <= 15 && !!password && !!(username || email) && !/\s/.test(password);
}
