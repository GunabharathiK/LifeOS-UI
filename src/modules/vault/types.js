import { FileLock2, Globe, KeyRound, Landmark, Wifi } from 'lucide-react';
import { z } from 'zod';
import { area, customFields, masterPassword, plain, secret } from './components/inputs.jsx';

const tags = { toForm: (v) => (v ?? []).join(', '), fromForm: (v) => [...new Set(v.split(',').map((t) => t.trim()).filter(Boolean))] };
const optional = (regex, message) => z.string().refine((v) => !v || regex.test(v), message);
const upper = { toForm: (v) => v ?? '', fromForm: (v) => v.trim().toUpperCase() };
const digits = { toForm: (v) => v ?? '', fromForm: (v) => v.replace(/[\s-]/g, '') };
const last4 = (n) => (n ? `•••• ${n.slice(-4)}` : '');
const join = (...parts) => parts.filter(Boolean).join(', ');
const category = (options) => ({ name: 'category', label: 'Category', type: 'select', required: true, options });

/**
 * One entry per kind of record.
 * fields: the form. details: what the record screen shows, where `hidden` stays masked until revealed.
 * find: the text that search looks through. It never includes passwords, PINs or secret values.
 */
export const TYPES = {
  login: {
    path: 'passwords', label: 'Websites & apps', noun: 'password', icon: Globe, copyable: 'password',
    categories: ['Personal', 'Work', 'Email', 'Social', 'Shopping', 'Money', 'Entertainment', 'Other'],
    empty: ['No passwords yet', 'Save a website or app login, or let the generator make a strong one.'],
    title: (d) => d.name, subtitle: (d) => d.username || d.email || d.url.replace(/^https?:\/\//, ''),
    find: (d) => [d.name, d.url, d.username, d.email, d.description, d.notes],
    fields: ({ options }) => [
      plain({ name: 'name', label: 'Website or app name', required: true }), { ...plain({ name: 'url', label: 'Website address', placeholder: 'https://' }), type: 'url' },
      plain({ name: 'username', label: 'Username', half: true }), { ...plain({ name: 'email', label: 'Email', inputMode: 'email' }), type: 'email', half: true },
      secret({ name: 'password', label: 'Password', required: true, strength: true, generator: true }), category(options),
      plain({ name: 'description', label: 'Description', max: 500 }), area({ name: 'notes', label: 'Additional notes' }),
    ],
    details: (d) => [{ label: 'Username', value: d.username, copy: true }, { label: 'Email', value: d.email, copy: true }, { label: 'Password', value: d.password, copy: true, hidden: true, strength: true }, { label: 'Website', value: d.url, link: true, copy: true }, { label: 'Description', value: d.description }, { label: 'Additional notes', value: d.notes, hidden: true, multiline: true }],
  },
  bank: {
    path: 'bank', label: 'Bank details', noun: 'bank account', icon: Landmark,
    empty: ['No bank accounts yet', 'Keep account numbers, IFSC codes and UPI IDs in one place.'],
    title: (d) => d.bankName, subtitle: (d) => join(d.accountType, last4(d.accountNumber)),
    find: (d) => [d.bankName, d.holder, d.ifsc, d.branch, d.accountType, d.upiId],
    fields: ({ record }) => [
      plain({ name: 'bankName', label: 'Bank name', required: true, half: true }), { name: 'accountType', label: 'Account type', type: 'select', required: true, options: ['Savings', 'Current', 'Other'], half: true },
      plain({ name: 'holder', label: 'Account holder name', required: true }),
      secret({ name: 'accountNumber', label: 'Account number', required: true, convert: digits, inputMode: 'numeric', autoComplete: 'off', rule: z.string().regex(/^[A-Za-z0-9]{4,34}$/, 'Enter the account number using digits or letters') }),
      { ...plain({ name: 'ifsc', label: 'IFSC code' }), convert: upper, rule: optional(/^[A-Z]{4}0[A-Z0-9]{6}$/, 'An IFSC code looks like ABCD0123456'), half: true }, plain({ name: 'branch', label: 'Branch name', half: true }),
      { ...plain({ name: 'upiId', label: 'UPI ID', hint: 'The ID only, like name@bank. Never write a UPI PIN anywhere in the vault.' }), rule: optional(/^[\w.-]+@[\w.-]+$/, 'A UPI ID looks like name@bank') },
      secret({ name: 'newPin', label: record?.data.pin ? 'New ATM PIN' : 'ATM PIN', inputMode: 'numeric', autoComplete: 'off', rule: optional(/^\d{4,6}$/, 'An ATM PIN has 4 to 6 digits'), hint: record?.data.pin ? 'A PIN is saved. Leave this empty to keep it.' : 'Optional. Leaving it out is safer.' }),
      { name: 'removePin', label: 'Delete the saved PIN', type: 'switch', when: (v) => !!record?.data.pin && !v.newPin },
      masterPassword({ when: (v) => !!v.newPin, hint: 'Needed because PINs are locked with a separate key.' }),
      area({ name: 'notes', label: 'Additional notes' }),
    ],
    details: (d) => [{ label: 'Account holder', value: d.holder, copy: true }, { label: 'Account number', value: d.accountNumber, copy: true, hidden: true, mask: last4(d.accountNumber) }, { label: 'IFSC code', value: d.ifsc, copy: true }, { label: 'Branch', value: d.branch }, { label: 'Account type', value: d.accountType }, { label: 'UPI ID', value: d.upiId, copy: true }, { label: 'ATM PIN', pin: true, value: d.pin }, { label: 'Additional notes', value: d.notes, hidden: true, multiline: true }],
  },
  note: {
    path: 'notes', label: 'Private notes', noun: 'private note', icon: FileLock2, categoryLabel: 'Note category',
    categories: ['Personal Secrets', 'Recovery Information', 'Security Information', 'Important Information', 'Private References'],
    empty: ['No private notes yet', 'Write down recovery codes and anything only you should read.'],
    title: (d) => d.title, subtitle: (d) => d.tags.join(', '), find: (d) => [d.title, d.content, ...d.tags],
    fields: ({ options }) => [
      plain({ name: 'title', label: 'Title', required: true }), { ...category(options), label: 'Note category' },
      area({ name: 'content', label: 'Note', required: true, rows: 9, max: 50_000, hint: 'Formatting: # heading, - list, 1. numbered list, **bold**, *italic*, `code`.' }),
      { ...plain({ name: 'tags', label: 'Tags', placeholder: 'family, backup codes' }), convert: tags, rule: z.array(z.string().max(40, 'Keep each tag under 40 characters')).max(20, 'Use at most 20 tags') },
    ],
    details: (d) => [{ label: 'Note', value: d.content, hidden: true, formatted: true, copy: true }, { label: 'Tags', value: d.tags.join(', ') }],
  },
  wifi: {
    path: 'wifi', label: 'Wi-Fi & networks', noun: 'network', icon: Wifi, copyable: 'password',
    empty: ['No networks yet', 'Save the Wi-Fi at home, at work or at your parents’ place.'],
    title: (d) => d.ssid, subtitle: (d) => join(d.location, d.router), find: (d) => [d.ssid, d.location, d.router, d.notes],
    fields: () => [plain({ name: 'ssid', label: 'Network name (SSID)', required: true }), secret({ name: 'password', label: 'Wi-Fi password', strength: true, generator: true, hint: 'Leave empty for an open network.' }), plain({ name: 'location', label: 'Location', half: true }), plain({ name: 'router', label: 'Router name', half: true }), area({ name: 'notes', label: 'Additional notes' })],
    details: (d) => [{ label: 'Wi-Fi password', value: d.password, copy: true, hidden: true }, { label: 'Location', value: d.location }, { label: 'Router name', value: d.router }, { label: 'Additional notes', value: d.notes, hidden: true, multiline: true }],
  },
  other: {
    path: 'other', label: 'Other secrets', noun: 'secret', icon: KeyRound, copyable: 'value',
    categories: ['Licence keys', 'Codes', 'Identity', 'Devices', 'Other'],
    empty: ['No other secrets yet', 'For licence keys, locker codes and anything that fits nowhere else.'],
    title: (d) => d.title, subtitle: () => '', find: (d) => [d.title, d.notes, ...d.fields.map((f) => f.label)],
    fields: ({ options }) => [plain({ name: 'title', label: 'Title', required: true }), category(options), secret({ name: 'value', label: 'Secret value', required: true, max: 5000, generator: true }), customFields({ name: 'fields', label: 'Custom fields' }), area({ name: 'notes', label: 'Notes' })],
    details: (d) => [{ label: 'Secret value', value: d.value, copy: true, hidden: true }, ...d.fields.map((f) => ({ label: f.label, value: f.value, copy: true, hidden: true })), { label: 'Notes', value: d.notes, hidden: true, multiline: true }],
  },
};
export const TYPE_LIST = Object.entries(TYPES).map(([type, t]) => ({ type, ...t }));
export const titleOf = (r) => (r.data ? TYPES[r.type].title(r.data) : 'Unreadable record');

/** Built-in categories are stored by name, custom ones by id so that renaming works. */
export const categoryOptions = (type, custom) => [...(TYPES[type].categories ?? []).map((n) => [n, n]), ...custom.filter((c) => c.data.type === type).map((c) => [c.id, c.data.name])];
export function categoryName(record, custom) {
  const key = record.data?.category;
  if (!key) return '';
  return categoryOptions(record.type, custom).find(([id]) => id === key)?.[1] ?? 'Uncategorised';
}
export function matches(record, q) {
  if (!record.data) return false;
  const text = TYPES[record.type].find(record.data).join('\n').toLowerCase();
  return q.toLowerCase().split(/\s+/).filter(Boolean).every((word) => text.includes(word));
}
