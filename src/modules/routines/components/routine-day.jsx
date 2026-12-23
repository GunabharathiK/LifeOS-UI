import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Check, ChevronLeft, ChevronRight, Circle, Minus, PartyPopper, TriangleAlert, X } from 'lucide-react';
import { Button, Card, IconButton, Progress, QueryState, SkeletonList } from '../../../shared/components/ui/index.jsx';
import { cn } from '../../../shared/lib/cn.js';
import { addDays, addMonths, formatLongDay, formatMonth, monthGrid, monthOf, nowTime, relativeDay, weekDays, weekdayName } from '../../../shared/lib/dates.js';
import { useToday, useUser } from '../../auth/index.js';
import { TaskList, progressOf, useSnoozeTask, useTasks } from '../../tasks/index.js';
import { groupDay, partsOf, timeUntil } from '../day.js';

const RESULTS = {
  done: { text: 'Done', icon: Check, tone: 'bg-sage-100 text-sage-700' },
  some: { text: 'Partly done or pending', icon: TriangleAlert, tone: 'bg-sun-soft text-sun-ink' },
  missed: { text: 'Not done', icon: X, tone: 'bg-rose-soft text-rose' },
  open: { text: 'Coming up', icon: Circle, tone: 'bg-sand/70 text-muted' },
  skipped: { text: 'Skipped', icon: Minus, tone: 'bg-sand text-muted' },
};
/** Re-renders twice a minute, so entries move from "later" to "next" to "pending" without a refresh. */
function useNow() {
  const { timezone } = useUser();
  const [now, setNow] = useState(() => nowTime(timezone));
  useEffect(() => { const t = setInterval(() => setNow(nowTime(timezone)), 30_000); return () => clearInterval(t); }, [timezone]);
  return now;
}
const Group = ({ title, count, tone = 'text-muted', children }) => (
  <section aria-label={title} className="mt-5">
    <h3 className={cn('mb-1 flex items-center gap-2 text-sm font-semibold', tone)}>{title}<span className="rounded-md bg-sand px-1.5 text-xs leading-5 text-ink">{count}</span></h3>
    {children}
  </section>
);

function DayPanel({ module, date, today, now, onDate }) {
  const snooze = useSnoozeTask();
  const query = useTasks({ from: date, to: date, module });
  const isToday = date === today;
  const near = relativeDay(date, today);
  const label = formatLongDay(date);
  return (
    <Card title={['Today', 'Tomorrow', 'Yesterday'].includes(near) ? near : label} action={
      <div className="flex items-center">
        {!isToday && <Button size="sm" variant="ghost" onClick={() => onDate(today)}>Back to today</Button>}
        <IconButton label="Previous day" icon={ChevronLeft} onClick={() => onDate(addDays(date, -1))} />
        <IconButton label="Next day" icon={ChevronRight} onClick={() => onDate(addDays(date, 1))} />
      </div>}>
      {query.isPlaceholderData ? <SkeletonList /> : <QueryState query={query}>{(all) => {
        const items = all.filter((t) => t.kind === 'task');
        const { next, late, later, completed, skipped } = groupDay(items, today, now);
        const p = progressOf(items);
        const group = (title, list, tone) => list.length > 0 && <Group title={title} count={list.length} tone={tone}><TaskList plain items={list} onSnooze={isToday ? snooze.mutate : undefined} /></Group>;
        if (!items.length) return <p className="py-6 text-center text-sm text-muted">Nothing scheduled on this day</p>;
        return (
          <>
            <div className="mb-2 flex items-baseline justify-between gap-3 text-sm text-muted"><span>{near !== label && ['Today', 'Tomorrow', 'Yesterday'].includes(near) && label}</span><span>{p.done} of {p.total} done</span></div>
            <Progress value={p.percent} label="Routine progress" />
            {next && (
              <section aria-label="Up next" className="mt-4 rounded-xl bg-sage-50 px-4 pt-3 pb-1">
                <h3 className="flex justify-between gap-3 text-sm font-semibold text-sage-700"><span>Up next</span><span>{timeUntil(next.startTime, now)}</span></h3>
                <TaskList plain items={[next]} onSnooze={snooze.mutate} />
              </section>
            )}
            {p.done === p.total && <p className="mt-4 flex items-center gap-2 rounded-xl bg-sage-50 p-4 text-sm font-medium text-sage-700"><PartyPopper className="size-5" aria-hidden />{isToday ? 'All done for today' : 'Everything was done'}</p>}
            {group(date < today ? 'Not done' : 'Pending', late, date < today ? 'text-rose' : 'text-sun-ink')}
            {group(isToday ? 'Later today' : 'Planned', later)}
            {group('Completed', completed, 'text-sage-700')}
            {group('Skipped', skipped)}
          </>
        );
      }}</QueryState>}
    </Card>
  );
}

function MonthPanel({ module, date, today, now, onDate }) {
  const [month, setMonth] = useState(monthOf(date));
  useEffect(() => setMonth(monthOf(date)), [date]);
  const grid = monthGrid(month);
  const days = monthOf(grid[35]) === month ? grid : grid.slice(0, 35);
  const query = useTasks({ from: grid[0], to: grid[41], module });
  const items = (query.data ?? []).filter((t) => t.kind === 'task');
  return (
    <Card title={<span aria-live="polite">{formatMonth(month)}</span>} action={
      <div className="flex items-center">
        <IconButton label="Previous month" icon={ChevronLeft} onClick={() => setMonth(addMonths(month, -1))} />
        <IconButton label="Next month" icon={ChevronRight} onClick={() => setMonth(addMonths(month, 1))} />
      </div>}>
      <QueryState query={query} loading={<SkeletonList rows={5} />}>{() => (
        <>
          <div className="grid grid-cols-7 pb-1 text-center text-xs font-medium text-muted" aria-hidden>{weekDays(today).map((d) => <span key={d}>{weekdayName(d)}</span>)}</div>
          <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
            {days.map((d) => {
              const parts = partsOf(items.filter((t) => t.scheduledDate === d), today, now);
              const summary = parts.map((p) => `${p.name}: ${RESULTS[p.result].text.toLowerCase()}`).join(', ') || 'nothing scheduled';
              return (
                <button key={d} type="button" onClick={() => onDate(d)} title={summary} aria-label={`${formatLongDay(d)}. ${summary}`} aria-pressed={d === date} aria-current={d === today ? 'date' : undefined}
                  className={cn('flex min-h-16 min-w-0 flex-col items-center gap-1 rounded-xl border border-line/70 p-1 transition-colors hover:border-sage-300 sm:min-h-[4.75rem]', monthOf(d) !== month && 'opacity-45', d === date && 'border-sage-600 bg-sage-50 ring-1 ring-sage-600')}>
                  <span className={cn('grid size-6 place-items-center rounded-full text-xs font-semibold', d === today && 'bg-sage-600 text-white')}>{Number(d.slice(8))}</span>
                  <span className="flex flex-col items-center gap-0.5 sm:flex-row">{parts.map(({ letter, result }) => {
                    const { icon: Icon, tone } = RESULTS[result];
                    return <span key={letter} data-result={result} className={cn('flex min-w-3.5 flex-col items-center rounded-md px-0.5 py-0.5 sm:px-px 2xl:px-1', tone)}><span className="hidden text-[10px] leading-3 font-semibold sm:block">{letter}</span><Icon className="size-3" strokeWidth={3} aria-hidden /></span>;
                  })}</span>
                </button>
              );
            })}
          </div>
          <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-xs text-muted">{Object.entries(RESULTS).map(([key, { text, icon: Icon, tone }]) => (
            <li key={key} className="flex items-center gap-1.5"><span className={cn('grid size-5 place-items-center rounded-md', tone)}><Icon className="size-3" strokeWidth={3} aria-hidden /></span>{text}</li>
          ))}</ul>
          <p className="mt-2 hidden text-xs text-muted sm:block">M is morning, A is afternoon, E is evening. Choose a day to see its routines.</p>
        </>
      )}</QueryState>
    </Card>
  );
}
/** One day's routines beside a month of results. The chosen day is kept in the address (?date=). */
export function RoutineCalendar({ module }) {
  const today = useToday();
  const now = useNow();
  const [params, setParams] = useSearchParams();
  const date = /^\d{4}-\d{2}-\d{2}$/.test(params.get('date') ?? '') ? params.get('date') : today;
  const onDate = (d) => setParams((p) => { const n = new URLSearchParams(p); if (d === today) n.delete('date'); else n.set('date', d); return n; }, { replace: true });
  const shared = { module, date, today, now, onDate };
  return <div className="grid items-start gap-4 xl:grid-cols-2"><DayPanel {...shared} /><MonthPanel {...shared} /></div>;
}
