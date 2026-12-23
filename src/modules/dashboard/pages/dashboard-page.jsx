import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Plus } from 'lucide-react';
import { Button, Card, Progress, QueryState, Skeleton } from '../../../shared/components/ui/index.jsx';
import { formatDay, formatLongDay, formatTime, nowTime, relativeDay, todayKey } from '../../../shared/lib/dates.js';
import { useGet } from '../../../shared/lib/query.js';
import { useUser } from '../../auth/index.js';
import { TaskDialog, TaskList, useSnoozeTask, useTaskStatus } from '../../tasks/index.js';
import { DayRibbon } from '../components/day-ribbon.jsx';
import { WIDGETS } from '../components/widgets.jsx';

export function useClock(tz) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 10_000); return () => clearInterval(t); }, []);
  return { time: nowTime(tz, now), today: todayKey(tz, now) };
}
export const greeting = (time) => (time < '05:00' ? 'Still up' : time < '12:00' ? 'Good morning' : time < '17:00' ? 'Good afternoon' : 'Good evening');

function NowPanel({ data, time, today, onAdd }) {
  const status = useTaskStatus();
  const { now, next, overdue } = data;
  const focus = now ?? overdue[0] ?? null;
  const untimed = data.tasks.find((t) => t.status === 'pending' && !t.startTime);
  const main = focus ?? untimed;
  const when = (t) => `${t.scheduledDate === today ? '' : `${relativeDay(t.scheduledDate, today)}, `}${formatTime(t.startTime)}`;
  return (
    <section aria-label="Right now" className="rounded-2xl bg-sage-700 p-5 text-white sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-x-8 gap-y-4">
        <div className="min-w-0 flex-1 basis-64">
          <p className="text-sm text-sage-100">{now ? 'Do this now' : focus ? `Overdue since ${formatDay(focus.scheduledDate)}` : main ? 'Any time today' : 'Right now'}</p>
          <p className="mt-0.5 text-2xl font-semibold text-balance sm:text-3xl">{main?.title ?? (data.progress.total && data.progress.completed === data.progress.total ? 'All done for today' : 'Nothing needs you')}</p>
          {main ? <button type="button" disabled={status.isPending} onClick={() => status.mutate({ item: main, status: 'completed' })} className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-lg bg-white px-4 text-sm font-semibold text-sage-700 hover:bg-sage-50 disabled:opacity-60"><Check className="size-4" aria-hidden />Mark done</button>
            : <button type="button" onClick={onAdd} className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-lg bg-white px-4 text-sm font-semibold text-sage-700 hover:bg-sage-50"><Plus className="size-4" aria-hidden />Plan something</button>}
        </div>
        <div className="min-w-44">
          <p className="text-sm text-sage-100">Next</p>
          <p className="mt-0.5 font-semibold">{next ? next.title : 'Nothing scheduled'}</p>
          {next && <p className="text-sm text-sage-100">{when(next)}</p>}
        </div>
      </div>
      <DayRibbon items={data.tasks} time={time} />
    </section>
  );
}
export function DashboardPage() {
  const user = useUser();
  const { time, today } = useClock(user.timezone);
  const query = useGet('/dashboard', undefined, { refetchInterval: 60_000 });
  const snooze = useSnoozeTask();
  const [adding, setAdding] = useState(false);
  return (
    <>
      <header className="mb-5 flex flex-wrap items-end justify-between gap-2">
        <h1 className="text-2xl font-semibold tracking-tight sm:text-[1.75rem]">{greeting(time)}, {user.name.split(' ')[0]}</h1>
        <p className="text-muted">{formatLongDay(today)}, <time className="font-semibold text-ink tabular-nums">{formatTime(time)}</time></p>
      </header>
      <QueryState query={query} loading={<div role="status" aria-label="Loading" className="space-y-4"><Skeleton className="h-56" /><div className="grid gap-4 lg:grid-cols-3"><Skeleton className="h-64 lg:col-span-2" /><Skeleton className="h-64" /></div></div>}>
        {(d) => (
          <div className="space-y-4">
            <NowPanel data={d} time={time} today={today} onAdd={() => setAdding(true)} />
            <div className="grid items-start gap-4 lg:grid-cols-3">
              <div className="space-y-4 lg:col-span-2">
                {d.overdue.length > 0 && <Card title={`Overdue (${d.overdue.length})`} className="border-rose/30"><TaskList items={d.overdue.slice(0, 5)} showDate onSnooze={snooze.mutate} />{d.overdue.length > 5 && <Link to="/planner" className="mt-2 inline-block text-sm font-medium text-sage-700 underline">See all {d.overdue.length}</Link>}</Card>}
                <Card title="Today" action={d.progress.total > 0 && <span className="text-sm text-muted">{d.progress.completed} of {d.progress.total} done, {d.progress.percent}%</span>}>
                  {d.progress.total > 0 && <Progress value={d.progress.percent} label="Today's tasks completed" />}
                  {d.tasks.length ? <TaskList items={d.tasks} onSnooze={snooze.mutate} /> : <div className="py-6 text-center text-sm text-muted"><p>Your day is empty. Add a task, or set up a routine and it will appear here each day.</p><Button variant="secondary" icon={Plus} className="mt-3" onClick={() => setAdding(true)}>Add task</Button></div>}
                </Card>
                {WIDGETS.filter((w) => w.main && d[w.module]).map(({ module, Widget }) => <Widget key={module} data={d[module]} all={d} />)}
              </div>
              <div className="space-y-4">{WIDGETS.filter((w) => !w.main && (['tomorrow', 'night'].includes(w.module) || d[w.module])).map(({ module, Widget }) => <Widget key={module} data={d[module]} all={d} />)}</div>
            </div>
          </div>
        )}
      </QueryState>
      {adding && <TaskDialog onClose={() => setAdding(false)} />}
    </>
  );
}
