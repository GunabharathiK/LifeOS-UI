import { formatInTimeZone } from 'date-fns-tz';

/** Date keys are 'YYYY-MM-DD'. Arithmetic runs in UTC so daylight saving can't shift a day. */
const utc = (key) => new Date(`${key}T00:00:00Z`);
const key = (d) => d.toISOString().slice(0, 10);
export const todayKey = (tz, now = new Date()) => formatInTimeZone(now, tz, 'yyyy-MM-dd');
export const nowTime = (tz, now = new Date()) => formatInTimeZone(now, tz, 'HH:mm');
export const addDays = (k, n) => key(new Date(utc(k).getTime() + n * 86_400_000));
export const diffDays = (a, b) => Math.round((utc(a) - utc(b)) / 86_400_000);
export const weekday = (k) => utc(k).getUTCDay();
export const startOfWeek = (k) => addDays(k, -((weekday(k) + 6) % 7));
export const weekDays = (k) => Array.from({ length: 7 }, (_, i) => addDays(startOfWeek(k), i));
export const monthOf = (k) => k.slice(0, 7);
export const addMonths = (month, n) => { const [y, m] = month.split('-').map(Number); return key(new Date(Date.UTC(y, m - 1 + n, 1))).slice(0, 7); };
export const monthEnd = (month) => addDays(`${addMonths(month, 1)}-01`, -1);
export const monthGrid = (month) => { const start = startOfWeek(`${month}-01`); return Array.from({ length: 42 }, (_, i) => addDays(start, i)); };
const fmt = (k, options) => new Intl.DateTimeFormat('en-IN', { timeZone: 'UTC', ...options }).format(utc(k));
export const formatDate = (k) => (k ? fmt(k, { day: 'numeric', month: 'short', year: 'numeric' }) : '');
export const formatDay = (k) => fmt(k, { weekday: 'short', day: 'numeric', month: 'short' });
export const formatLongDay = (k) => fmt(k, { weekday: 'long', day: 'numeric', month: 'long' });
export const formatMonth = (m) => fmt(`${m}-01`, { month: 'long', year: 'numeric' });
export const weekdayName = (k, style = 'short') => fmt(k, { weekday: style });
export const relativeDay = (k, today) => ({ 0: 'Today', 1: 'Tomorrow', '-1': 'Yesterday' }[diffDays(k, today)] ?? formatDay(k));
export const formatTime = (t) => {
  if (!t) return '';
  const [h, m] = t.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
};
export const formatInstant = (iso, tz) => formatInTimeZone(new Date(iso), tz, 'd MMM, h:mm a');
export const WEEKDAYS = [[1, 'Mon'], [2, 'Tue'], [3, 'Wed'], [4, 'Thu'], [5, 'Fri'], [6, 'Sat'], [0, 'Sun']];

export function describeRecurrence(r) {
  if (!r || r.freq === 'none') return 'Does not repeat';
  if (r.freq === 'dates') return `On ${r.dates.length} chosen ${r.dates.length === 1 ? 'date' : 'dates'}`;
  const unit = { daily: 'day', weekly: 'week', monthly: 'month' }[r.freq];
  const every = r.interval > 1 ? `Every ${r.interval} ${unit}s` : `Every ${unit}`;
  const days = r.freq === 'weekly' && r.weekdays?.length ? ` on ${WEEKDAYS.filter(([d]) => r.weekdays.includes(d)).map(([, n]) => n).join(', ')}` : '';
  return `${every}${days}${r.until ? ` until ${formatDate(r.until)}` : ''}`;
}
