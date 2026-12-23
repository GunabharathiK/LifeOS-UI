import { Moon, Pause, Pencil, Play, Plus, Sparkles } from 'lucide-react';
import { RecordDialogs } from '../../../shared/components/record-page.jsx';
import { Badge, Button, Card, Empty, IconButton, Progress, QueryState } from '../../../shared/components/ui/index.jsx';
import { api } from '../../../shared/lib/api.js';
import { describeRecurrence, formatTime } from '../../../shared/lib/dates.js';
import { useAction, useGet } from '../../../shared/lib/query.js';
import { useOpenRecord } from '../../../shared/lib/use-open.js';
import { useToday } from '../../auth/index.js';
import { TaskList, progressOf, useSnoozeTask, useTasks } from '../../tasks/index.js';
import { beautyCategoryField } from './category.jsx';

const DAILY = { freq: 'daily', interval: 1, weekdays: [], dates: [], until: null };
const ORDINALS = ['1st', '2nd', '3rd', '4th', '5th', '6th'];
const EXTRA = ORDINALS.slice(1).map((nth, i) => ({ name: `time${i + 2}`, label: `${nth} time`, type: 'time', required: true, half: true, when: (v) => Number(v.timesPerDay) >= i + 2 }));
const timesOf = (r) => [r.startTime, ...(r.extraTimes ?? [])].filter(Boolean);
/** The form asks for each time in its own field; the API stores the first one and a list of the others. */
const toForm = (r) => ({ ...r, timesPerDay: String(1 + (r.extraTimes?.length ?? 0)), ...Object.fromEntries((r.extraTimes ?? []).map((t, i) => [`time${i + 2}`, t])) });
function fromForm({ timesPerDay, ...values }) {
  const names = EXTRA.map((f) => f.name);
  const rest = Object.fromEntries(Object.entries(values).filter(([k]) => !names.includes(k)));
  return { ...rest, extraTimes: names.slice(0, Number(timesPerDay) - 1).map((n) => values[n]) };
}
function checkDayTimes(v) {
  if (Number(v.timesPerDay) < 2) return {};
  const errors = v.startTime ? {} : { startTime: 'Choose the 1st time' };
  const seen = new Set([v.startTime]);
  for (const { name } of EXTRA) {
    if (v[name] && seen.has(v[name])) errors[name] = 'This time is already used';
    seen.add(v[name]);
  }
  return errors;
}
const fieldsFor = (module, today) => [
  { name: 'name', label: 'Routine name', required: true, max: 100 },
  ...(module === 'beauty' ? [beautyCategoryField] : []),
  { name: 'date', label: 'Starts on', type: 'date', required: true, default: today, half: true },
  { name: 'timesPerDay', label: 'Times a day', type: 'select', required: true, default: '1', half: true, options: ORDINALS.map((_, i) => [String(i + 1), ['Once', 'Twice'][i] ?? `${i + 1} times`]) },
  { name: 'startTime', label: 'Time', type: 'time', half: true }, ...EXTRA,
  { name: 'recurrence', label: 'Repeat', type: 'recurrence', default: DAILY }, { name: 'reminders', label: 'Remind me', type: 'reminders', default: [0] },
  { name: 'steps', label: 'Steps', type: 'checklist', addLabel: 'Add step' }, { name: 'notes', label: 'Notes', type: 'textarea', max: 2000 },
];
/** Today's checklist for one module's routines. */
export function TodayRoutines({ module, title }) {
  const today = useToday();
  const snooze = useSnoozeTask();
  const query = useTasks({ from: today, to: today, module });
  return (
    <QueryState query={query}>{(items) => {
      const list = items.filter((t) => t.kind === 'task');
      const p = progressOf(list);
      return (
        <Card title={title} action={p.total > 0 && <span className="text-sm text-muted">{p.done} of {p.total} done</span>}>
          {list.length ? <><Progress value={p.percent} label={`${title} progress`} /><TaskList items={list} onSnooze={snooze.mutate} /></> : <p className="text-sm text-muted">Nothing scheduled for today</p>}
        </Card>
      );
    }}</QueryState>
  );
}
export function RoutineManager({ module, starterText }) {
  const today = useToday();
  const state = useOpenRecord('/routines');
  const query = useGet('/routines', { module });
  const starters = useAction(() => api.post('/routines/starters', { module }), { success: 'Routines added. Change them any time.' });
  const toggle = useAction((r) => api.patch(`/routines/${r.id}`, { active: !r.active }), { success: (r) => (r.active ? 'Routine resumed' : 'Routine paused') });
  return (
    <>
      <Card title="Your routines" action={<Button size="sm" variant="secondary" icon={Plus} onClick={state.create}>Add routine</Button>}>
        <QueryState query={query} empty={<Empty icon={module === 'night' ? Moon : Sparkles} title="No routines yet" action={<div className="flex flex-wrap justify-center gap-2"><Button loading={starters.isPending} onClick={() => starters.mutate()}>Use suggested routines</Button><Button variant="secondary" onClick={state.create}>Make my own</Button></div>}>{starterText}</Empty>}>
          {(rows) => <ul className="divide-y divide-line/60">{rows.map((r) => (
            <li key={r.id} className="flex items-center gap-1 py-2">
              <div className="min-w-0 flex-1"><p className="font-medium">{r.name} {!r.active && <Badge>Paused</Badge>}</p>
                <p className="text-sm text-muted">{describeRecurrence(r.recurrence)}{timesOf(r).length > 0 && ` at ${timesOf(r).sort().map(formatTime).join(', ')}`}{r.steps.length > 0 && `, ${r.steps.length} ${r.steps.length === 1 ? 'step' : 'steps'}`}</p></div>
              <IconButton label={`${r.active ? 'Pause' : 'Resume'} ${r.name}`} icon={r.active ? Pause : Play} disabled={toggle.isPending} onClick={() => toggle.mutate(r)} />
              <IconButton label={`Edit ${r.name}`} icon={Pencil} onClick={() => state.open(r.id)} />
            </li>
          ))}</ul>}
        </QueryState>
      </Card>
      <RecordDialogs state={{ ...state, record: { ...state.record, data: state.record.data && toForm(state.record.data) } }} check={checkDayTimes} path="/routines" noun="routine" fields={fieldsFor(module, today)} transform={(v) => ({ ...fromForm(v), module })} warning="It leaves your planner. Days you already completed stay in your reports." />
    </>
  );
}
