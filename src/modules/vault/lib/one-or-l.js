/**
 * Text readers mix up 1, l and I. The shape tells them apart: a 1 has a small flag to the left of its top, an l or I doesn't.
 * ink: { at(x, y): 0 white to 255 black, width }. Returns true, false, or null when the shape doesn't say.
 */
export function looksLikeOne(ink, { x0, x1, y0, y1 }) {
  const h = y1 - y0;
  if (h < 8) return null;
  const column = (x, from, to) => { if (x < 0 || x >= ink.width) return 0; let sum = 0; let n = 0; for (let y = Math.round(y0 + h * from); y < y0 + h * to; y += 1) { sum += ink.at(x, y); n += 1; } return n ? sum / n : 0; };
  const lower = (x) => column(x, 0.5, 0.82);
  // The box may include the letter before, so the stem is the last strong stroke in it.
  let strongest = 0;
  for (let x = x0; x <= x1; x += 1) strongest = Math.max(strongest, lower(x));
  if (strongest < 60) return null;
  let stem = x1;
  while (stem > x0 && lower(stem) < strongest * 0.75) stem -= 1;
  while (stem > x0 && lower(stem - 1) >= lower(stem)) stem -= 1;
  // From the stem leftwards, over the empty gap beside it, and no further than the next letter.
  let flag = 0; let gap = false;
  for (let x = stem - 1; x >= stem - h * 0.4; x -= 1) {
    const low = lower(x);
    if (low < strongest * 0.6) { gap = true; flag += column(x, 0.03, 0.42) - low; } else if (gap) break;
  }
  if (!gap) return null;
  // In typewriter fonts an l has a flag too, along with a foot. Then the shape proves nothing.
  const foot = column(Math.round(stem + h * 0.22), 0.88, 1) > strongest * 0.5;
  if (flag > strongest * 0.9) return foot ? null : true;
  return flag < strongest * 0.6 ? false : null;
}
/** In typewriter fonts every letter takes the same room, and an l has a flag like a 1. */
function isFixedWidth(symbols) {
  const middles = symbols.map(({ bbox }) => (bbox.x0 + bbox.x1) / 2);
  const steps = middles.slice(1).map((m, i) => m - middles[i]).sort((a, b) => a - b);
  if (steps.length < 4) return false;
  const usual = steps[Math.floor(steps.length / 2)];
  return steps.filter((d) => Math.abs(d - usual) < usual * 0.2).length >= steps.length * 0.75;
}
/** Rewrites l and I where the shape is clearly a 1. The tops of r, f and T reach over the next letter, so after those it can't tell. */
export const fixOnes = (lines, ink) => lines.map(({ text, symbols }) => {
  if (isFixedWidth(symbols)) return text.trimEnd();
  const chars = [...text.trimEnd()]; let s = 0;
  return chars.map((c, i) => {
    if (/\s/.test(c)) return c;
    const symbol = symbols[s]; s += 1;
    return /[lI]/.test(c) && symbol?.text === c && !/[rfFTPY7]/.test(chars[i - 1] ?? '') && looksLikeOne(ink, symbol.bbox) ? '1' : c;
  }).join('');
}).join('\n');
