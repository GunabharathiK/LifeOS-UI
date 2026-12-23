import { fromBase64, openCategory, openPin, openRecord, sealCategory, sealPin, sealRecord } from './crypto.js';

const BATCH_BYTES = 600_000; // the server accepts 1 MB per request
const BATCH_ITEMS = 400;
const isBlob = (b) => { try { return b?.v === 1 && fromBase64(b.salt).length === 32 && fromBase64(b.iv).length === 12 && fromBase64(b.ct).length > 16; } catch { return false; } };

export function parseBackup(text) {
  let file;
  try { file = JSON.parse(text); } catch { file = null; }
  if (file?.format !== 'lifeos-vault-backup' || file.version !== 1 || !Array.isArray(file.records) || !Array.isArray(file.categories) || !isBlob(file.keys?.vault) || !isBlob(file.keys?.pin)) throw new Error('This is not a LifeOS vault backup');
  return file;
}
/** Decrypts each item with the backup's keys and encrypts it again for this vault. Damaged items are counted, not hidden. */
export async function reencrypt(file, from, to, { skip }) {
  const records = []; const categories = []; let damaged = 0;
  for (const { id, type, payload, favorite, createdAt, updatedAt } of file.records) {
    if (skip.has(id)) continue;
    try {
      const data = await openRecord(from.vault, type, id, payload);
      if (data.pin) data.pin = await sealPin(to.pin, id, await openPin(from.pin, id, data.pin));
      records.push({ id, type, favorite: !!favorite, createdAt, updatedAt, payload: await sealRecord(to.vault, type, id, data) });
    } catch { damaged += 1; }
  }
  for (const { id, payload } of file.categories) {
    if (skip.has(id)) continue;
    try { categories.push({ id, payload: await sealCategory(to.vault, id, await openCategory(from.vault, id, payload)) }); } catch { damaged += 1; }
  }
  return { records, categories, damaged };
}
export function inBatches({ records, categories }) {
  const batches = [{ records: [], categories: [] }]; let size = 0; let count = 0;
  for (const [kind, items] of [['categories', categories], ['records', records]]) for (const item of items) {
    const n = JSON.stringify(item).length;
    if (count && (size + n > BATCH_BYTES || count >= BATCH_ITEMS)) { batches.push({ records: [], categories: [] }); size = 0; count = 0; }
    batches.at(-1)[kind].push(item); size += n; count += 1;
  }
  return batches;
}
