import { Link } from 'react-router-dom';
import { Card, PageHeader, QueryState } from '../../../shared/components/ui/index.jsx';
import { addDays, formatDay, formatTime } from '../../../shared/lib/dates.js';
import { useGet } from '../../../shared/lib/query.js';
import { useToday } from '../../auth/index.js';
import { useTasks } from '../../tasks/index.js';
import { OutfitSummary } from '../../wardrobe/index.js';
import { RoutineManager, TodayRoutines } from '../components/routines.jsx';

export function NightPage() {
  const today = useToday();
  const tomorrow = addDays(today, 1);
  const dash = useGet('/dashboard');
  const schedule = useTasks({ from: tomorrow, to: tomorrow });
  return (
    <>
      <PageHeader title="Night Routine" description="Get tomorrow ready tonight." />
      <div className="grid items-start gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2"><TodayRoutines module="night" title="Tonight" /><RoutineManager module="night" starterText="Start with a checklist for tomorrow's schedule, outfit, ironing, bag, documents, charging and alarm." /></div>
        <div className="space-y-4">
          <Card title="Tomorrow's outfit"><QueryState query={dash}>{(d) => <OutfitSummary plan={d.wardrobe.tomorrow} />}</QueryState></Card>
          <Card title={`Tomorrow, ${formatDay(tomorrow)}`} action={<Link className="text-sm font-medium text-sage-700 underline" to={`/planner?date=${tomorrow}`}>Open</Link>}>
            <QueryState query={schedule} empty={<p className="text-sm text-muted">Nothing planned yet</p>}>{(rows) => <ul className="space-y-2 text-sm">{rows.map((t) => <li key={t.id} className="flex gap-3"><span className="w-20 shrink-0 text-muted">{t.startTime ? formatTime(t.startTime) : 'Any time'}</span><span className="font-medium">{t.title}</span></li>)}</ul>}</QueryState>
          </Card>
        </div>
      </div>
    </>
  );
}
