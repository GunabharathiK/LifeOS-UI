import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { CalendarDays, ChevronLeft, ChevronRight, Plus, Repeat } from 'lucide-react';
import { Button, Card, Empty, IconButton, PageHeader, QueryState, Skeleton, Tabs } from '../../../shared/components/ui/index.jsx';
import { cn } from '../../../shared/lib/cn.js';
import { addDays, addMonths, formatLongDay, formatMonth, formatTime, monthGrid, monthOf, relativeDay, startOfWeek, weekDays, weekdayName } from '../../../shared/lib/dates.js';
import { useGet } from '../../../shared/lib/query.js';
import { useToday } from '../../auth/index.js';
import { moduleTone, recordLink } from '../../../shared/lib/module-registry.js';
import { TaskDialog } from '../../tasks/index.js';

const VIEWS = [['day', 'Day'], ['week', 'Week'], ['month', 'Month'], ['agenda', 'Agenda']];
export function rangeFor(view, date) {
  if (view === 'day') return { from: date, to: date };
  if (view === 'week') return { from: startOfWeek(date), to: addDays(startOfWeek(date), 6) };
  if (view === 'agenda') return { from: date, to: addDays(date, 29) };
  const grid = monthGrid(monthOf(date));
  return { from: grid[0], to: grid[41] };
}
function move(view, date, dir) {
  if (view === 'day') return addDays(date, dir);
  if (view === 'week') return addDays(date, 7 * dir);
  if (view === 'agenda') return addDays(date, 30 * dir);
  return `${addMonths(monthOf(date), dir)}-01`;
}
function Entry({ item, onOpen, compact }) {
  return (
    <button type="button" onClick={() => onOpen(item)} title={item.title} className={cn('flex w-full min-w-0 items-center gap-2 rounded-md text-left hover:bg-sand', compact ? 'px-1 py-0.5 text-xs' : 'min-h-11 px-2 py-1.5 text-sm')}>
      <span className={cn('size-2 shrink-0 rounded-full', moduleTone(item.module))} aria-hidden />
      {!compact && <span className="w-[4.6rem] shrink-0 text-muted">{item.startTime ? formatTime(item.startTime) : 'Any time'}</span>}
      <span className={cn('truncate', item.status !== 'pending' && 'text-muted line-through')}>{item.title}</span>
      {!compact && item.recurring && <Repeat className="ml-auto size-3.5 shrink-0 text-muted" aria-label="Repeats" />}
    </button>
  );
}
function DayGrid({ items, onOpen }) {
  const any = items.filter((i) => !i.startTime);
  const hours = Array.from({ length: 24 }, (_, h) => h);
  const first = Math.min(7, ...items.filter((i) => i.startTime).map((i) => Number(i.startTime.slice(0, 2))));
  return (
    <>
      {any.length > 0 && <div className="mb-2 border-b border-line/60 pb-2">{any.map((i) => <Entry key={i.id} item={i} onOpen={onOpen} />)}</div>}
      {hours.slice(first).map((h) => (
        <div key={h} className="flex min-h-12 border-b border-line/40 last:border-0">
          <span className="w-16 shrink-0 pt-2 text-xs text-muted">{formatTime(`${String(h).padStart(2, '0')}:00`)}</span>
          <div className="min-w-0 flex-1">{items.filter((i) => i.startTime && Number(i.startTime.slice(0, 2)) === h).map((i) => <Entry key={i.id} item={i} onOpen={onOpen} />)}</div>
        </div>
      ))}
    </>
  );
}
export function CalendarPage() {
  const today = useToday();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const view = VIEWS.some(([v]) => v === params.get('view')) ? params.get('view') : 'month';
  const date = /^\d{4}-\d{2}-\d{2}$/.test(params.get('date') ?? '') ? params.get('date') : today;
  const go = (patch) => setParams({ view, date, ...patch }, { replace: true });
  const range = rangeFor(view, date);
  const events = useGet('/calendar', range, { placeholderData: (p) => p });
  const [dialog, setDialog] = useState(null);
  const open = (item) => { const link = recordLink(item); if (link) navigate(link); else setDialog({ item }); };
  const title = view === 'month' ? formatMonth(monthOf(date)) : view === 'day' ? formatLongDay(date) : `${relativeDay(range.from, today)} to ${relativeDay(range.to, today)}`;
  const on = (items, d) => items.filter((i) => i.scheduledDate === d);
  return (
    <>
      <PageHeader title="Calendar"><Button icon={Plus} onClick={() => setDialog({ defaults: { date, kind: 'event' } })}>Add event</Button></PageHeader>
      <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-2">
        <Tabs label="Calendar view" tabs={VIEWS} value={view} onChange={(v) => go({ view: v })} />
        <div className="flex items-center">
          <IconButton label="Previous" icon={ChevronLeft} onClick={() => go({ date: move(view, date, -1) })} />
          <IconButton label="Next" icon={ChevronRight} onClick={() => go({ date: move(view, date, 1) })} />
          <Button variant="ghost" onClick={() => go({ date: today })}>Today</Button>
        </div>
        <h2 className="text-lg font-semibold" aria-live="polite">{title}</h2>
      </div>
      <QueryState query={events} loading={<Skeleton className="h-96" />}>{(items) => {
        if (view === 'month') {
          return (
            <>
              <Card className="p-0 sm:p-0">
                <div className="grid grid-cols-7 border-b border-line/60 text-center text-xs font-medium text-muted">{weekDays(date).map((d) => <span key={d} className="py-2">{weekdayName(d)}</span>)}</div>
                <div className="grid grid-cols-7">
                  {monthGrid(monthOf(date)).map((d) => {
                    const list = on(items, d);
                    return (
                      <div key={d} className={cn('min-h-14 min-w-0 border-r border-b border-line/50 p-1 sm:min-h-28 [&:nth-child(7n)]:border-r-0', monthOf(d) !== monthOf(date) && 'bg-paper/70 text-muted', d === date && 'bg-sage-50')}>
                        <button type="button" onClick={() => go({ date: d })} aria-label={`${formatLongDay(d)}, ${list.length} entries`} aria-current={d === today ? 'date' : undefined} className={cn('grid size-7 place-items-center rounded-full text-sm', d === today && 'bg-sage-600 font-semibold text-white')}>{Number(d.slice(8))}</button>
                        <div className="hidden sm:block">{list.slice(0, 3).map((i) => <Entry key={i.id} item={i} onOpen={open} compact />)}
                          {list.length > 3 && <button type="button" className="px-1 text-xs font-medium text-sage-700 underline" onClick={() => go({ view: 'day', date: d })}>{list.length - 3} more</button>}</div>
                        <div className="mt-0.5 flex justify-center gap-0.5 sm:hidden" aria-hidden>{list.slice(0, 4).map((i) => <span key={i.id} className={cn('size-1.5 rounded-full', moduleTone(i.module))} />)}</div>
                      </div>
                    );
                  })}
                </div>
              </Card>
              <Card title={formatLongDay(date)} className="mt-4 sm:hidden">{on(items, date).length ? on(items, date).map((i) => <Entry key={i.id} item={i} onOpen={open} />) : <p className="text-sm text-muted">Nothing on this day</p>}</Card>
            </>
          );
        }
        if (view === 'day') return <Card>{<DayGrid items={items} onOpen={open} />}</Card>;
        const days = view === 'week' ? weekDays(date) : [...new Set(items.map((i) => i.scheduledDate))];
        if (!days.length) return <Card><Empty icon={CalendarDays} title="Nothing in the next 30 days">Add an event, or plan something in any module and it appears here.</Empty></Card>;
        return (
          <div className={cn('grid gap-3', view === 'week' && 'md:grid-cols-2 xl:grid-cols-7')}>{days.map((d) => (
            <Card key={d} title={relativeDay(d, today)} className={cn(view === 'week' && 'sm:p-3', d === today && 'border-sage-500')}>
              {on(items, d).length ? on(items, d).map((i) => (view === 'week' ? <div key={i.id} className="py-0.5">{i.startTime && <span className="block pl-1 text-xs text-muted">{formatTime(i.startTime)}</span>}<Entry item={i} onOpen={open} compact /></div> : <Entry key={i.id} item={i} onOpen={open} />)) : <p className="text-sm text-muted">Free</p>}
            </Card>
          ))}</div>
        );
      }}</QueryState>
      {dialog && <TaskDialog {...dialog} onClose={() => setDialog(null)} />}
    </>
  );
}
