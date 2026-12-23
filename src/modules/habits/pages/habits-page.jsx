import { useState } from 'react';
import { ChevronLeft, ChevronRight, Flame, Minus, Pencil, Plus, Repeat2 } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { RecordDialogs } from '../../../shared/components/record-page.jsx';
import { Badge, Button, Card, Empty, IconButton, Modal, PageHeader, QueryState } from '../../../shared/components/ui/index.jsx';
import { api } from '../../../shared/lib/api.js';
import { cn } from '../../../shared/lib/cn.js';
import { addMonths, formatDay, formatMonth, monthEnd, monthOf, startOfWeek, weekday, weekDays, weekdayName } from '../../../shared/lib/dates.js';
import { useAction, useGet } from '../../../shared/lib/query.js';
import { useOpenRecord } from '../../../shared/lib/use-open.js';
import { useToday } from '../../auth/index.js';

const fields = (today) => [
  { name: 'name', label: 'Habit', required: true, max: 100 }, { name: 'frequency', label: 'How often', type: 'select', required: true, default: 'daily', options: [['daily', 'Daily'], ['weekly', 'Some days each week']] },
  { name: 'weekdays', label: 'Only on (leave empty for every day)', type: 'weekdays', when: (v) => v.frequency === 'daily' },
  { name: 'target', label: 'Target', type: 'number', required: true, min: 1, max: 50, default: 1, half: true, hint: 'Times a day, or days a week.' }, { name: 'reminderTime', label: 'Remind me at', type: 'time', half: true, when: (v) => v.frequency === 'daily' },
  { name: 'startDate', label: 'Start date', type: 'date', required: true, default: today }, { name: 'notes', label: 'Notes', type: 'textarea', max: 2000 }, { name: 'archived', label: 'Archived', type: 'switch' },
];
const COLORS = { done: 'bg-sage-600 text-white', skipped: 'bg-sun-soft text-sun-ink', missed: 'bg-rose-soft text-rose', open: 'border border-sage-500', off: 'text-muted/60' };
const NAMES = { done: 'done', skipped: 'skipped', missed: 'missed', open: 'not done yet', off: 'not due' };
const useLog = () => useAction(({ id, ...body }) => api.put(`/habits/${id}/log`, body));

function Heat({ recent }) {
  return <div role="img" aria-label={`Last 12 weeks: ${recent.filter((d) => d.state === 'done').length} days done`} className="grid grid-flow-col grid-rows-7 gap-1">{recent.map((d) => <span key={d.date} title={`${formatDay(d.date)}: ${NAMES[d.state]}`} className={cn('size-3 rounded-[3px] bg-sand', { done: 'bg-sage-600', skipped: 'bg-sun', missed: 'bg-rose/25', open: 'bg-sand outline outline-sage-500' }[d.state])} />)}</div>;
}
export function weeklyChart(recent, today) {
  const weeks = [...new Set(recent.map((d) => startOfWeek(d.date)))].slice(-8);
  return weeks.map((w) => ({ week: w === startOfWeek(today) ? 'This week' : formatDay(w).replace(/^\w+,? /, ''), days: recent.filter((d) => startOfWeek(d.date) === w && d.state === 'done').length }));
}
function Detail({ habit, onEdit, onClose }) {
  const today = useToday();
  const [month, setMonth] = useState(monthOf(today));
  const days = useGet(`/habits/${habit.id}/days`, { from: `${month}-01`, to: monthEnd(month) });
  const log = useLog();
  const cycle = (d) => log.mutate({ id: habit.id, date: d.date, ...(d.state === 'done' ? { skipped: true } : d.state === 'skipped' ? { count: 0 } : { count: habit.frequency === 'daily' ? habit.target : 1 }) });
  const s = habit.stats;
  return (
    <Modal title={habit.name} onClose={onClose}>
      <dl className="mb-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">{[['Streak', `${s.streak} ${s.unit}${s.streak === 1 ? '' : 's'}`], ['Best', `${s.best} ${s.unit}${s.best === 1 ? '' : 's'}`], [s.unit === 'week' ? 'Last 4 weeks' : 'Last 30 days', `${s.month.percent}%`], ['Missed days', s.unit === 'week' ? 'Not tracked' : s.missed]].map(([k, v]) => <div key={k}><dt className="text-muted">{k}</dt><dd className="font-semibold">{v}</dd></div>)}</dl>
      <h3 className="mb-1 text-sm font-semibold">Days done each week</h3>
      <div className="mb-4 h-36"><ResponsiveContainer><BarChart data={weeklyChart(habit.recent, today)} margin={{ left: -30, top: 4 }}><CartesianGrid vertical={false} stroke="#dfdfd5" /><XAxis dataKey="week" tick={{ fontSize: 11, fill: '#636a62' }} tickLine={false} axisLine={false} interval="preserveStartEnd" /><YAxis domain={[0, 7]} ticks={[0, 3, 7]} tick={{ fontSize: 11, fill: '#636a62' }} tickLine={false} axisLine={false} /><Tooltip cursor={{ fill: '#ecebe3' }} formatter={(v) => [v, 'Days done']} /><Bar dataKey="days" fill="#4c6650" radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false} /></BarChart></ResponsiveContainer></div>
      <div className="flex items-center justify-between"><h3 className="text-sm font-semibold">{formatMonth(month)}</h3><span><IconButton label="Previous month" icon={ChevronLeft} onClick={() => setMonth(addMonths(month, -1))} /><IconButton label="Next month" icon={ChevronRight} disabled={month >= monthOf(today)} onClick={() => setMonth(addMonths(month, 1))} /></span></div>
      <div className="grid grid-cols-7 gap-1 text-center text-xs text-muted">{weekDays(today).map((d) => <span key={d}>{weekdayName(d, 'narrow')}</span>)}</div>
      <QueryState query={days}>{(rows) => <div className="mt-1 grid grid-cols-7 gap-1">{Array.from({ length: (weekday(`${month}-01`) + 6) % 7 }, (_, i) => <span key={i} />)}{rows.map((d) => <button key={d.date} type="button" disabled={d.date > today || d.date < habit.startDate || log.isPending} onClick={() => cycle(d)} aria-label={`${formatDay(d.date)}, ${NAMES[d.state]}`} className={cn('grid aspect-square max-h-11 w-full place-items-center rounded-lg text-sm', COLORS[d.state])}>{Number(d.date.slice(8))}</button>)}</div>}</QueryState>
      <p className="mt-3 text-sm text-muted">Tap a day to change it from done, to skipped, to empty. Skipped days don't count as done.</p>
      <div className="mt-4 flex justify-end"><Button variant="secondary" icon={Pencil} onClick={onEdit}>Edit habit</Button></div>
    </Modal>
  );
}
function HabitCard({ habit: h, onOpen }) {
  const today = useToday();
  const log = useLog();
  const { state, count, due } = h.today;
  const max = h.frequency === 'daily' ? h.target : 1;
  const set = (body) => log.mutate({ id: h.id, date: today, ...body });
  return (
    <Card as="article" className="flex flex-col gap-3">
      <div className="flex items-start justify-between gap-2"><button type="button" onClick={onOpen} className="min-w-0 text-left"><h2 className="truncate font-semibold hover:underline">{h.name}</h2><p className="text-sm text-muted">{h.frequency === 'weekly' ? `${h.stats.week.done} of ${h.target} days this week` : due ? (h.target > 1 ? `${count} of ${h.target} today` : 'Daily') : 'Not due today'}</p></button>
        <Badge tone={h.stats.streak ? 'sage' : 'neutral'}><Flame className="size-3.5" aria-hidden />{h.stats.streak} {h.stats.unit}{h.stats.streak === 1 ? '' : 's'}</Badge></div>
      <Heat recent={h.recent} />
      <div className="mt-auto flex items-center gap-2">
        {max > 1 ? <><IconButton label={`One less ${h.name}`} icon={Minus} disabled={!count || log.isPending} onClick={() => set({ count: count - 1 })} /><span className="min-w-12 text-center font-semibold tabular-nums">{count}/{max}</span><IconButton label={`One more ${h.name}`} icon={Plus} disabled={log.isPending} onClick={() => set({ count: count + 1 })} /></>
          : <Button size="sm" variant={state === 'done' ? 'primary' : 'secondary'} disabled={log.isPending} onClick={() => set({ count: state === 'done' ? 0 : 1 })}>{state === 'done' ? 'Done today' : 'Mark done'}</Button>}
        {state !== 'done' && due && <Button size="sm" variant="ghost" disabled={log.isPending} onClick={() => set(state === 'skipped' ? { count: 0 } : { skipped: true })}>{state === 'skipped' ? 'Undo skip' : 'Skip today'}</Button>}
        <span className="ml-auto text-sm text-muted">{h.stats.month.percent}% this month</span>
      </div>
    </Card>
  );
}
export function HabitsPage() {
  const today = useToday();
  const state = useOpenRecord('/habits');
  const [detail, setDetail] = useState(null);
  const [archived, setArchived] = useState(false);
  const query = useGet('/habits/overview');
  const shown = query.data?.find((h) => h.id === detail);
  return (
    <>
      <PageHeader title="Habit Tracker">{query.data?.some((h) => h.archived) && <Button variant="ghost" onClick={() => setArchived(!archived)}>{archived ? 'Hide archived' : 'Show archived'}</Button>}<Button icon={Plus} onClick={state.create}>Add habit</Button></PageHeader>
      <QueryState query={query} empty={<Card><Empty icon={Repeat2} title="Start with one small habit" action={<Button icon={Plus} onClick={state.create}>Add habit</Button>}>Track it daily or a few days a week, and watch your streak build.</Empty></Card>}>{(rows) => <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{rows.filter((h) => archived || !h.archived).map((h) => <HabitCard key={h.id} habit={h} onOpen={() => setDetail(h.id)} />)}</div>}</QueryState>
      {shown && <Detail habit={shown} onClose={() => setDetail(null)} onEdit={() => { setDetail(null); state.open(shown.id); }} />}
      <RecordDialogs state={state} path="/habits" noun="habit" fields={fields(today)} transform={(v) => (v.frequency === 'weekly' ? { ...v, weekdays: [], reminderTime: null } : v)} check={(v) => (v.frequency === 'weekly' && v.target > 7 ? { target: 'A week has 7 days' } : {})} warning="Its whole history is deleted too. Archive it instead to keep the history." />
    </>
  );
}
