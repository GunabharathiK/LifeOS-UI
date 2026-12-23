import languageUrl from '@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz?url';
import coreUrl from 'tesseract.js-core/tesseract-core-simd-lstm.wasm.js?url';
import workerUrl from 'tesseract.js/dist/worker.min.js?url';
import { agree, findLogin, looksLikeLogin } from './login-text.js';
import { fixOnes } from './one-or-l.js';

/**
 * Reads a login screenshot inside this browser. The picture and its text never leave the page: the reader and its
 * language file come from LifeOS itself, nothing is cached, and the reader is ended after each picture.
 */
const MAX_BYTES = 15 * 1024 * 1024;
const TIMEOUT = 60_000;
const DETECT_TIMEOUT = 20_000;
/** Each picture is read at several sizes. A slip rarely happens at all of them. Larger is not better: letters blur. */
const SIZES = [2.5, 2, 3, 1.5, 3.5];
const LONGEST = 4200;

/**
 * Wipes the borders of input boxes, which are otherwise read as letters or hide whole rows. A border is long, thin and
 * darker than what lies on both sides of it. Text is too short to count, and a shaded box is too thick.
 */
function removeLines(px, width, height, scale) {
  const before = new Uint8Array(width * height); for (let i = 0; i < before.length; i += 1) before[i] = px[i * 4];
  const reach = Math.ceil(3 * scale);
  const wipe = (length, across, limit, index) => {
    for (let b = reach; b < across - reach; b += 1) {
      let start = 0;
      for (let a = 0; a <= length; a += 1) {
        if (a < length && before[index(a, b)] + 12 < Math.min(before[index(a, b - reach)], before[index(a, b + reach)])) continue;
        if (a - start >= limit) for (let i = start; i < a; i += 1) px[index(i, b) * 4] = Math.max(before[index(i, b - reach)], before[index(i, b + reach)]);
        start = a + 1;
      }
    }
  };
  wipe(width, height, Math.max(40 * scale, width * 0.12), (x, y) => y * width + x);
  wipe(height, width, Math.max(28 * scale, height * 0.05), (y, x) => y * width + x);
}
/** Enlarges small text, evens out contrast and turns dark screens light. */
function prepare(bitmap, size, longest = LONGEST) {
  const scale = Math.min(size, longest / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas'); canvas.width = Math.round(bitmap.width * scale); canvas.height = Math.round(bitmap.height * scale);
  const g = canvas.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#fff'; g.fillRect(0, 0, canvas.width, canvas.height); g.imageSmoothingQuality = 'high'; g.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const image = g.getImageData(0, 0, canvas.width, canvas.height); const px = image.data;
  const counts = new Uint32Array(256); let sum = 0; const total = px.length / 4;
  for (let i = 0; i < px.length; i += 4) { const v = Math.round(px[i] * 0.299 + px[i + 1] * 0.587 + px[i + 2] * 0.114); px[i] = v; counts[v] += 1; sum += v; }
  const at = (share) => { let n = 0; for (let v = 0; v < 256; v += 1) { n += counts[v]; if (n >= total * share) return v; } return 255; };
  const low = at(0.005); const range = Math.max(1, at(0.995) - low); const dark = sum / total < 110;
  for (let i = 0; i < px.length; i += 4) { const v = Math.max(0, Math.min(255, ((px[i] - low) / range) * 255)); px[i] = dark ? 255 - v : v; }
  removeLines(px, canvas.width, canvas.height, scale);
  for (let i = 0; i < px.length; i += 4) { px[i + 1] = px[i]; px[i + 2] = px[i]; }
  g.putImageData(image, 0, 0);
  return { canvas, ink: { width: canvas.width, at: (x, y) => 255 - (px[(y * canvas.width + x) * 4] ?? 255) } };
}
/** Opens the picture, runs use(recognise, bitmap) with a fresh reader, and always ends the reader. */
async function withReader(file, limit, use) {
  if (!file.type.startsWith('image/')) throw new Error('Choose a picture, such as a PNG or JPG screenshot.');
  if (file.size > MAX_BYTES) throw new Error('This picture is larger than 15 MB.');
  let bitmap;
  try { bitmap = await createImageBitmap(file); } catch { throw new Error("This picture couldn't be opened. Use a PNG, JPG or WEBP screenshot."); }
  let worker; let timer; let over = false;
  try {
    const { default: tesseract } = await import('tesseract.js');
    const work = (async () => {
      worker = await tesseract.createWorker('eng', 1, {
        // The library adds "/eng.traineddata.gz" to this. After a question mark that changes nothing, so our own file is fetched.
        langPath: `${new URL(languageUrl, window.location.href).href}?`, workerPath: workerUrl, corePath: coreUrl, workerBlobURL: false, cacheMethod: 'none', errorHandler: () => {},
      }, { load_system_dawg: '0', load_freq_dawg: '0' }); // passwords are not dictionary words
      if (over) { worker.terminate(); return null; }
      await worker.setParameters({ tessedit_pageseg_mode: '6', preserve_interword_spaces: '1' });
      return use(async (size, longest) => {
        const { canvas, ink } = prepare(bitmap, size, longest);
        const { data } = await worker.recognize(canvas, {}, { text: true, blocks: true });
        canvas.width = 0; canvas.height = 0;
        const lines = (data.blocks ?? []).flatMap((b) => b.paragraphs.flatMap((q) => q.lines)).map((l) => ({ text: l.text, symbols: l.words.flatMap((w) => w.symbols) }));
        return { text: lines.map((l) => l.text.trimEnd()).join('\n'), fixed: fixOnes(lines, ink) };
      }, bitmap);
    })();
    return await Promise.race([work, new Promise((_, no) => { timer = setTimeout(() => no(new Error('timeout')), limit); })]);
  } catch { throw new Error("The picture couldn't be read on this device. Type the details in instead."); }
  finally { over = true; clearTimeout(timer); worker?.terminate(); bitmap.close(); }
}
export const readLogin = (file) => withReader(file, TIMEOUT, async (recognise) => {
  const readings = [];
  for (const size of SIZES) { const { text, fixed } = await recognise(size); readings.push({ read: findLogin(text), fixed: findLogin(fixed) }); }
  return agree(readings);
});
/** One quick look, or two for a small picture. */
export const detectLogin = (file) => withReader(file, DETECT_TIMEOUT, async (recognise, { width, height }) => {
  for (const size of Math.max(width, height) < 900 ? [2.5, 1.5] : [2]) if (looksLikeLogin((await recognise(size, 2600)).text)) return true;
  return false;
});
