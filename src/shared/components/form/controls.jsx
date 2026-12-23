import { Plus, X } from 'lucide-react';
import { WEEKDAYS, formatDate } from '../../lib/dates.js';
import { cn } from '../../lib/cn.js';
import { Button, IconButton } from '../ui/index.jsx';

const chip = (on) => cn('min-h-10 rounded-lg border border-line px-3 text-sm font-medium sm:min-h-9', on ? 'border-sage-600 bg-sage-600 text-white' : 'bg-surface text-muted hover:bg-sand/60');
const toggle = (list, v) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

export const Weekdays = ({ value, onChange }) => (
  <div className="flex flex-wrap gap-1.5">
    {WEEKDAYS.map(([d, name]) => <button key={d} type="button" aria-pressed={value.includes(d)} className={chip(value.includes(d))} onClick={() => onChange(toggle(value, d))}>{name}</button>)}
  </div>
);
const OFFSETS = [[0, 'At the time'], [10, '10 min before'], [30, '30 min before'], [60, '1 hour before'], [1440, '1 day before'], [2880, '2 days before']];
export const Reminders = ({ value, onChange }) => (
  <div className="flex flex-wrap gap-1.5">
    {OFFSETS.map(([m, name]) => <button key={m} type="button" aria-pressed={value.includes(m)} className={chip(value.includes(m))} onClick={() => onChange(toggle(value, m).slice(-5))}>{name}</button>)}
  </div>
);
export function Recurrence({ value, onChange, id }) {
  const set = (patch) => onChange({ ...value, ...patch });
  const unit = { daily: 'days', weekly: 'weeks', monthly: 'months' }[value.freq];
  return (
    <div className="space-y-3">
      <select id={id} className="control" value={value.freq} onChange={(e) => set({ freq: e.target.value, interval: 1 })}>
        <option value="none">Does not repeat</option><option value="daily">Daily</option><option value="weekly">Weekly</option>
        <option value="monthly">Monthly</option><option value="dates">On specific dates</option>
      </select>
      {value.freq === 'weekly' && <Weekdays value={value.weekdays} onChange={(weekdays) => set({ weekdays })} />}
      {unit && (
        <div className="grid grid-cols-2 gap-3 text-sm">
          <label className="space-y-1"><span className="text-muted">Every how many {unit}</span>
            <input type="number" min="1" max="365" className="control" value={value.interval} onChange={(e) => set({ interval: e.target.value })} /></label>
          <label className="space-y-1"><span className="text-muted">Until (optional)</span>
            <input type="date" className="control" value={value.until ?? ''} onChange={(e) => set({ until: e.target.value })} /></label>
        </div>
      )}
      {value.freq === 'dates' && (
        <div className="space-y-2">
          <input type="date" aria-label="Add a date" className="control" value="" onChange={(e) => e.target.value && set({ dates: [...new Set([...value.dates, e.target.value])].sort() })} />
          <div className="flex flex-wrap gap-1.5">{value.dates.map((d) => (
            <button key={d} type="button" className={chip(false)} onClick={() => set({ dates: value.dates.filter((x) => x !== d) })}>{formatDate(d)} <X className="inline size-3.5" aria-label="Remove" /></button>
          ))}</div>
        </div>
      )}
    </div>
  );
}
export function Rows({ value, onChange, render, blank, addLabel = 'Add item' }) {
  return (
    <div className="space-y-2">
      {value.map((row, i) => (
        <div key={i} className="flex items-start gap-1.5">
          <div className="min-w-0 flex-1">{render(row, (next) => onChange(value.map((r, j) => (j === i ? next : r))), i)}</div>
          <IconButton label={`Remove row ${i + 1}`} icon={X} onClick={() => onChange(value.filter((_, j) => j !== i))} />
        </div>
      ))}
      <Button variant="secondary" size="sm" icon={Plus} onClick={() => onChange([...value, blank()])}>{addLabel}</Button>
    </div>
  );
}
export const Lines = ({ value, onChange, addLabel, label }) => (
  <Rows value={value} onChange={onChange} blank={() => ''} addLabel={addLabel} render={(row, set, i) => <input className="control" aria-label={`${label} ${i + 1}`} value={row} onChange={(e) => set(e.target.value)} />} />
);
export const Checklist = ({ value, onChange, addLabel, label }) => (
  <Rows value={value} onChange={onChange} blank={() => ({ title: '' })} addLabel={addLabel} render={(row, set, i) => <input className="control" aria-label={`${label} ${i + 1}`} value={row.title} onChange={(e) => set({ ...row, title: e.target.value })} />} />
);
export const Switch = ({ checked, onChange, label, id }) => (
  <button id={id} type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)}
    className={cn('relative h-7 w-12 shrink-0 rounded-full transition-colors', checked ? 'bg-sage-600' : 'bg-line')}>
    <span className={cn('absolute top-1 left-1 size-5 rounded-full bg-white shadow transition-transform', checked && 'translate-x-5')} />
  </button>
);
