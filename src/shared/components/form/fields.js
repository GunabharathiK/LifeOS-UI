import { z } from 'zod';
import { toInput, toMinor } from '../../lib/money.js';

/**
 * Forms are described as data: [{ name, label, type, required, ... }].
 * Each type says how a stored value becomes an input value (toForm) and back (fromForm).
 */
const blankToNull = (v) => (v === '' || v === undefined ? null : v);
const same = { toForm: (v) => v ?? '', fromForm: (v) => (typeof v === 'string' ? v.trim() : v) };
const nullable = { toForm: (v) => v ?? '', fromForm: blankToNull };
const list = { toForm: (v) => v ?? [], fromForm: (v) => v };
export const TYPES = {
  text: same, textarea: same, email: same, url: same,
  date: nullable, time: nullable, month: nullable, select: nullable,
  number: { toForm: (v) => v ?? '', fromForm: (v) => (blankToNull(v) === null ? null : Number(v)) },
  money: { toForm: toInput, fromForm: (v) => (blankToNull(v) === null ? null : toMinor(v)) },
  switch: { toForm: (v) => !!v, fromForm: (v) => !!v },
  weekdays: list, reminders: list, files: list,
  lines: { toForm: (v) => v ?? [], fromForm: (v) => v.map((s) => s.trim()).filter(Boolean) },
  checklist: { toForm: (v) => v ?? [], fromForm: (v) => v.filter((i) => i.title.trim()).map((i) => ({ ...i, title: i.title.trim() })) },
  recurrence: { toForm: (v) => ({ freq: 'none', interval: 1, weekdays: [], dates: [], until: null, ...v }), fromForm: (v) => ({ ...v, interval: Number(v.interval) || 1, until: v.until || null }) },
};
const typeOf = (f) => f.convert ?? TYPES[f.type ?? 'text'];

function ruleFor(f) {
  const required = `${f.label} is required`;
  const max = f.max ?? 200;
  switch (f.type ?? 'text') {
    case 'number': {
      const n = z.number(`Enter a number`).min(f.min ?? 0, `Must be at least ${f.min ?? 0}`).max(f.max ?? 1e6, `Must be at most ${f.max ?? 1e6}`);
      return f.required ? n : n.nullable();
    }
    case 'money': {
      const n = z.number('Enter an amount like 250 or 99.50').refine((v) => !f.required || v > 0, 'Amount must be more than zero');
      return f.required ? n : n.nullable();
    }
    case 'date': case 'time': case 'month': case 'select': return f.required ? z.string(required).min(1, required) : z.string().nullable();
    case 'url': return z.string().refine((v) => !v || /^https?:\/\/\S+$/i.test(v), 'Enter a link starting with http:// or https://');
    case 'email': return z.union([z.literal(''), z.email('Enter a valid email address')]);
    case 'text': case 'textarea': {
      const s = z.string().max(f.type === 'textarea' ? f.max ?? 5000 : max, 'This is too long');
      return f.required ? s.min(1, required) : s;
    }
    case 'recurrence': return z.any().refine((r) => r.freq !== 'dates' || r.dates.length, 'Add at least one date');
    case 'lines': case 'checklist': case 'items': return f.required ? z.array(z.any()).min(1, `Add at least one item`) : z.array(z.any());
    default: return z.any();
  }
}
export const toFormValues = (fields, record = {}) => Object.fromEntries(fields.map((f) => [f.name, typeOf(f).toForm(record[f.name] ?? f.default)]));
export const fromFormValues = (fields, values) => Object.fromEntries(fields.map((f) => [f.name, typeOf(f).fromForm(values[f.name])]));

/** Validates with the field rules plus an optional check(values) => { field: message }. */
export function createResolver(fields, check) {
  return (values) => {
    const visible = fields.filter((f) => !f.when || f.when(values));
    const data = fromFormValues(visible, values);
    const errors = {};
    const parsed = z.object(Object.fromEntries(visible.map((f) => [f.name, f.rule ?? ruleFor(f)]))).safeParse(data);
    if (!parsed.success) for (const i of parsed.error.issues) errors[i.path[0]] ??= { type: 'validate', message: i.message };
    for (const [k, message] of Object.entries(check?.(data) ?? {})) errors[k] ??= { type: 'validate', message };
    return Object.keys(errors).length ? { values: {}, errors } : { values: data, errors: {} };
  };
}
export const checkTimes = ({ startTime, endTime }) => {
  if (endTime && !startTime) return { startTime: 'Add a start time first' };
  if (endTime && endTime <= startTime) return { endTime: 'Must be after the start time' };
  return {};
};
