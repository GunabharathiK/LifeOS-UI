import { useDeferredValue, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, ListChecks, Plus } from 'lucide-react';
import { Button, Card, Empty, IconButton, PageHeader, Progress, QueryState, Tabs } from '../../../shared/components/ui/index.jsx';
import { addDays, formatLongDay, relativeDay, startOfWeek, weekDays } from '../../../shared/lib/dates.js';
import { useGet } from '../../../shared/lib/query.js';
import { useToday } from '../../auth/index.js';
import { listModules } from '../../../shared/lib/module-registry.js';

import { TaskDialog } from '../components/task-dialog.jsx';
import { TaskList } from '../components/task-row.jsx';
import { progressOf, useOverdue, useSnoozeTask, useTasks } from '../data.js';

const STATUS = [['', 'Any status'], ['pending', 'To do'], ['completed', 'Done'], ['skipped', 'Skipped']];
export function PlannerPage() {
  const onSnooze = useSnoozeTask().mutate;
  const today = useToday();
  const [params, setParams] = useSearchParams();
  const date = /^\d{4}-\d{2}-\d{2}$/.test(params.get('date') ?? '') ? params.get('date') : today;
  const view = params.get('view') === 'week' ? 'week' : 'day';
  const update = (patch) => setParams((p) => { const n = new URLSearchParams(p); for (const [k, v] of Object.entries(patch)) n.set(k, v); return n; }, { replace: true });
  const [filters, setFilters] = useState({ category: '', module: '', status: '' });
  const [text, setText] = useState('');
  const q = useDeferredValue(text.trim());
  const [adding, setAdding] = useState(false);
  const range = view === 'week' ? { from: startOfWeek(date), to: addDays(startOfWeek(date), 6) } : { from: date, to: date };
  const active = Object.fromEntries(Object.entries({ ...filters, q }).filter(([, v]) => v));
  const tasks = useTasks({ ...range, ...active });
  const overdue = useOverdue();
  const categories = useGet('/categories', { kind: 'task' });
  const step = view === 'week' ? 7 : 1;
  const late = overdue.data?.filter((t) => t.scheduledDate < today) ?? [];
  const progress = progressOf(tasks.data ?? []);
  const select = (name, label, options) => <select aria-label={label} className="control sm:w-auto" value={filters[name]} onChange={(e) => setFilters({ ...filters, [name]: e.target.value })}>{options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>;
  const none = <Empty icon={ListChecks} title={Object.keys(active).length ? 'No tasks match these filters' : 'Nothing planned'} action={<Button variant="secondary" icon={Plus} onClick={() => setAdding(true)}>Add task</Button>}>{!Object.keys(active).length && 'Tasks from every module show up here on their day.'}</Empty>;
  return (
    <>
      <PageHeader title="Daily Planner"><Button icon={Plus} onClick={() => setAdding(true)}>Add task</Button></PageHeader>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Tabs label="View" tabs={[['day', 'Day'], ['week', 'Week']]} value={view} onChange={(v) => update({ view: v })} />
        <div className="flex items-center">
          <IconButton label={`Previous ${view}`} icon={ChevronLeft} onClick={() => update({ date: addDays(date, -step) })} />
          <input type="date" aria-label="Go to date" className="control w-auto" value={date} onChange={(e) => e.target.value && update({ date: e.target.value })} />
          <IconButton label={`Next ${view}`} icon={ChevronRight} onClick={() => update({ date: addDays(date, step) })} />
        </div>
        {date !== today && <Button variant="ghost" onClick={() => update({ date: today })}>Today</Button>}
      </div>
      <div className="mb-4 grid grid-cols-2 gap-2 sm:flex">
        <input type="search" aria-label="Search tasks" placeholder="Search tasks" className="control col-span-2 sm:w-56" value={text} onChange={(e) => setText(e.target.value)} />
        {select('category', 'Category', [['', 'Any category'], ...(categories.data?.map((c) => [c.name, c.name]) ?? [])])}
        {select('module', 'Module', [['', 'Any module'], ...listModules().filter((m) => m.schedules || m.name === 'planner').map((m) => [m.name, m.label])])}
        {select('status', 'Status', STATUS)}
      </div>
      {late.length > 0 && <Card title={`Overdue (${late.length})`} className="mb-4 border-rose/30"><TaskList items={late} showDate onSnooze={onSnooze} /></Card>}
      {view === 'day' ? (
        <Card title={date === today ? `Today, ${formatLongDay(date)}` : formatLongDay(date)} action={progress.total > 0 && <span className="text-sm text-muted">{progress.done} of {progress.total} done</span>}>
          {progress.total > 0 && <div className="mb-2"><Progress value={progress.percent} label="Tasks completed" /></div>}
          <QueryState query={tasks} empty={none}>{(items) => <TaskList items={items} onSnooze={onSnooze} />}</QueryState>
        </Card>
      ) : (
        <QueryState query={tasks} empty={<Card>{none}</Card>}>{(items) => (
          <div className="grid gap-4 lg:grid-cols-2">{weekDays(date).map((d) => {
            const day = items.filter((t) => t.scheduledDate === d);
            return <Card key={d} title={relativeDay(d, today)}>{day.length ? <TaskList items={day} onSnooze={onSnooze} /> : <p className="text-sm text-muted">Nothing planned</p>}</Card>;
          })}</div>
        )}</QueryState>
      )}
      {adding && <TaskDialog defaults={{ date }} onClose={() => setAdding(false)} />}
    </>
  );
}
