import { categoryOptions } from '../finance/index.js';

export const STATUSES = { uploaded: ['Newly uploaded', 'neutral'], processing: ['Reading', 'neutral'], review: ['Waiting for you', 'sun'], organized: ['Saved', 'sage'], failed: ['Failed', 'rose'], rejected: ['Rejected', 'neutral'] };
export const isBusy = (d) => ['uploaded', 'processing'].includes(d.status);
export const percent = (c) => `${Math.round(c * 100)}%`;
export const isUnsure = (c) => c < 0.6;

/** Turns the server's field list into form fields, filling in choices that depend on the person's own data. */
export function reviewFields(defs, { accounts, categories, applications }, extracted, Badge) {
  const choices = {
    account: () => accounts.filter((a) => a.status === 'active').map((a) => [a.id, a.name]), application: () => applications.map((a) => [a.id, `${a.company}: ${a.title}`]),
    expenseCategory: () => categoryOptions(categories, 'expense'), incomeCategory: () => categoryOptions(categories, 'income'),
  };
  return defs.map(({ when, ...f }) => ({
    ...f, ...(choices[f.type] && { type: 'select', options: choices[f.type]() }), ...(when && { when: (v) => Object.entries(when).every(([k, x]) => v[k] === x) }),
    badge: extracted[f.name] ? <Badge confidence={extracted[f.name].confidence} /> : null,
  }));
}
