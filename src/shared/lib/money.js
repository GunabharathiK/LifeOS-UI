/** The API uses integer minor units (paise). Only these helpers convert to and from what people type and read. */
export function toMinor(input) {
  const s = String(input ?? '').replace(/[,\s₹]/g, '');
  const m = /^(\d{1,11})(?:\.(\d{1,2}))?$/.exec(s);
  return m ? Number(m[1]) * 100 + Number((m[2] ?? '').padEnd(2, '0')) : NaN;
}
export const toInput = (minor) => (minor === null || minor === undefined ? '' : minor % 100 ? (minor / 100).toFixed(2) : String(minor / 100));
let currency = 'INR';
export const setCurrency = (c) => { currency = c; };
export const formatMoney = (minor, { compact } = {}) => new Intl.NumberFormat('en-IN', {
  style: 'currency', currency, minimumFractionDigits: minor % 100 && !compact ? 2 : 0, maximumFractionDigits: compact ? 1 : 2, notation: compact ? 'compact' : 'standard',
}).format((minor ?? 0) / 100);
