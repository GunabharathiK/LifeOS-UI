export const SETS = {
  upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', lower: 'abcdefghijklmnopqrstuvwxyz', numbers: '0123456789', symbols: '!@#$%^&*()-_=+[]{};:,.?/',
};
export const DEFAULTS = { length: 20, upper: true, lower: true, numbers: true, symbols: true };
export const LIMITS = { min: 8, max: 64 };

/** An unbiased random integer below n. Values from the uneven tail of the range are drawn again. */
export function randomInt(n) {
  const limit = Math.floor(2 ** 32 / n) * n; const box = new Uint32Array(1);
  do crypto.getRandomValues(box); while (box[0] >= limit);
  return box[0] % n;
}
const pick = (s) => s[randomInt(s.length)];

/** One character from each chosen set, the rest from all of them, then shuffled (Fisher-Yates). */
export function generatePassword({ length, ...chosen }) {
  const sets = Object.keys(SETS).filter((k) => chosen[k]).map((k) => SETS[k]);
  if (!sets.length) return '';
  const all = sets.join('');
  const out = [...sets.map(pick), ...Array.from({ length: length - sets.length }, () => pick(all))];
  for (let i = out.length - 1; i > 0; i--) { const j = randomInt(i + 1); [out[i], out[j]] = [out[j], out[i]]; }
  return out.join('');
}
