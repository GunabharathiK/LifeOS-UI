import { Link } from 'react-router-dom';
import { Badge, Card, Progress } from '../../../shared/components/ui/index.jsx';
import { OutfitSummary } from '../../wardrobe/index.js';
import { ChecklistItems } from '../../tasks/index.js';
import { formatMoney } from '../../../shared/lib/money.js';
import { formatTime, relativeDay } from '../../../shared/lib/dates.js';

export const More = ({ to, children = 'Open' }) => <Link to={to} className="text-sm font-medium text-sage-700 underline-offset-2 hover:underline">{children}</Link>;
export const Line = ({ to, title, meta }) => (
  <li><Link to={to} className="-mx-2 flex min-h-11 items-center justify-between gap-3 rounded-lg px-2 text-sm hover:bg-sand/60"><span className="truncate font-medium">{title}</span><span className="shrink-0 text-muted">{meta}</span></Link></li>
);
function Tomorrow({ all }) {
  const items = all.tomorrow.filter((t) => t.status === 'pending');
  return (
    <Card title="Tomorrow" action={<More to="/planner?view=week">Week</More>}>
      {items.length ? <ul>{items.slice(0, 5).map((t) => <Line key={t.id} to={`/planner?date=${t.scheduledDate}`} title={t.title} meta={t.startTime ? formatTime(t.startTime) : ''} />)}</ul> : <p className="text-sm text-muted">Nothing planned yet</p>}
      {items.length > 5 && <p className="mt-1 text-sm text-muted">and {items.length - 5} more</p>}
    </Card>
  );
}
function Career({ data, all }) {
  const day = (d) => relativeDay(d, all.today);
  return (
    <Card title="Interviews and assessments" action={<More to="/career">Career</More>}>
      {data.interviews.length + data.assessments.length === 0 && <p className="text-sm text-muted">Nothing in the next 30 days</p>}
      <ul>
        {data.interviews.map((i) => <Line key={i.id} to={`/career/interviews?open=${i.id}`} title={`${i.company}${i.round ? `, ${i.round}` : ''}`} meta={`${day(i.date)} ${formatTime(i.startTime)}`} />)}
        {data.assessments.map((a) => <Line key={a.id} to={`/career/assessments?open=${a.id}`} title={`${a.company}: ${a.name}`} meta={`${a.deadline ? 'Due ' : ''}${day(a.deadline ?? a.date)}`} />)}
      </ul>
    </Card>
  );
}
const MEAL_ORDER = ['breakfast', 'lunch', 'snacks', 'dinner'];
const MEAL_NAMES = { breakfast: 'Breakfast', lunch: 'Lunch', snacks: 'Snacks', dinner: 'Dinner' };
function Food({ data }) {
  return (
    <Card title="Today's meals" action={<More to="/food">Plan</More>}>
      {data.length ? <ul>{[...data].sort((a, b) => MEAL_ORDER.indexOf(a.meal) - MEAL_ORDER.indexOf(b.meal)).map((m) => <Line key={m.id} to={`/food?open=${m.id}`} title={m.title} meta={`${MEAL_NAMES[m.meal]}${m.cookAt ? `, ${formatTime(m.cookAt)}` : ''}`} />)}</ul> : <p className="text-sm text-muted">No meals planned for today</p>}
    </Card>
  );
}
const Outfits = ({ data }) => (
  <Card title="Outfit" action={<More to="/outfits">Plan</More>}>
    <h3 className="mb-1 text-sm text-muted">Today</h3><OutfitSummary plan={data.today} />
    <h3 className="mt-4 mb-1 text-sm text-muted">Tomorrow</h3><OutfitSummary plan={data.tomorrow} />
  </Card>
);
const RoutineCard = ({ title, to, items, empty, extra }) => (
  <Card title={title} action={<More to={to} />}>
    {items.length ? <div className="space-y-3">{items.map((t) => { const done = t.checklist.filter((c) => c.done).length; return (
      <details key={t.id}><summary className="flex min-h-9 items-center gap-2 text-sm font-medium"><span className="flex-1">{t.title}</span>{t.status === 'completed' ? <Badge tone="sage">Done</Badge> : t.status === 'skipped' ? <Badge>Skipped</Badge> : <span className="font-normal text-muted">{t.checklist.length ? `${done}/${t.checklist.length}` : formatTime(t.startTime)}</span>}</summary>{t.checklist.length > 0 && <ChecklistItems item={t} />}</details>
    ); })}</div> : <p className="text-sm text-muted">{empty}</p>}
    {extra}
  </Card>
);
const Beauty = ({ data, all }) => <RoutineCard title="Beauty routine" to="/beauty" empty="No routine today" items={all.tasks.filter((t) => t.module === 'beauty' && t.kind === 'task')}
  extra={data.expiring.length > 0 && <p className="mt-3 text-sm text-sun-ink">Expiring: {data.expiring.map((p) => `${p.name} (${relativeDay(p.expiryDate, all.today)})`).join(', ')}</p>} />;
const Night = ({ all }) => <RoutineCard title="Tonight" to="/night-routine" empty="No night routine set up" items={all.tasks.filter((t) => t.module === 'night')} />;
const Habits = ({ data }) => (
  <Card title="Habits" action={<More to="/habits" />}>
    {data.length ? <ul>{data.map((h) => <Line key={h.id} to="/habits" title={h.name} meta={h.state === 'done' ? 'Done' : h.state === 'skipped' ? 'Skipped' : h.target > 1 && h.frequency === 'daily' ? `${h.count}/${h.target}` : `${h.streak} ${h.unit} streak`} />)}</ul> : <p className="text-sm text-muted">No habits due today</p>}
  </Card>
);
function Finance({ data: f, all }) {
  const row = (label, value) => <div><dt className="text-sm text-muted">{label}</dt><dd className="text-lg font-semibold tabular-nums">{value}</dd></div>;
  return (
    <Card title="Money this month" action={<More to="/finance">Finance</More>}>
      <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">{row('Available', formatMoney(f.available))}{row('Spent', formatMoney(f.expenses))}{row('Income', formatMoney(f.income))}{row('Budget left', f.budget ? formatMoney(f.budget.remaining) : 'Not set')}</dl>
      {f.budget && <div className="mt-4"><Progress value={f.budget.percent} tone={f.budget.percent > 100 ? 'rose' : f.budget.percent >= 80 ? 'sun' : 'sage'} label="Monthly budget used" /><p className="mt-1 text-sm text-muted">{f.budget.percent}% of {formatMoney(f.budget.limit)} used</p></div>}
      {f.recent.length > 0 && <><h3 className="mt-4 mb-1 text-sm font-semibold">Recent</h3><ul>{f.recent.slice(0, 4).map((t) => <Line key={t.id} to={`/finance/transactions?open=${t.id}`} title={t.title} meta={`${relativeDay(t.date, all.today)}, ${t.type === 'income' ? '+' : t.type === 'expense' ? '−' : ''}${formatMoney(t.amount)}`} />)}</ul></>}
      {f.upcoming.length > 0 && <><h3 className="mt-4 mb-1 text-sm font-semibold">Coming up</h3><ul>{f.upcoming.slice(0, 3).map((u) => <Line key={u.recurringId + u.date} to="/finance" title={u.title} meta={`${relativeDay(u.date, all.today)}, ${formatMoney(u.amount)}`} />)}</ul></>}
    </Card>
  );
}
const Shopping = ({ data }) => (
  <Card title="Shopping" action={<More to="/shopping" />}>
    {data.count ? <ul>{data.items.map((i) => <Line key={i.id} to={`/shopping?list=${i.list}`} title={i.name} meta={i.estimatedPrice === null ? '' : formatMoney(i.estimatedPrice)} />)}</ul> : <p className="text-sm text-muted">Nothing to buy</p>}
    {data.count > data.items.length && <p className="mt-1 text-sm text-muted">and {data.count - data.items.length} more</p>}
  </Card>
);
const Documents = ({ data }) => (
  <Card title="Smart Upload" action={<More to="/upload">{data.review || data.failed ? 'Review' : 'Upload'}</More>}>
    <p className={data.review ? 'text-sm font-medium' : 'text-sm text-muted'}>{data.review ? `${data.review} ${data.review === 1 ? 'document is' : 'documents are'} waiting for you to check` : data.processing ? `Reading ${data.processing} ${data.processing === 1 ? 'document' : 'documents'}` : 'Screenshots, bills and invitations become entries here.'}</p>
    {data.failed > 0 && <p className="mt-1 text-sm text-rose">{data.failed} could not be read</p>}
  </Card>
);
/** Each widget shows what its module returned in the dashboard response. */
export const WIDGETS = [{ module: 'career', main: true, Widget: Career }, { module: 'finance', main: true, Widget: Finance }, { module: 'food', main: true, Widget: Food }, { module: 'documents', Widget: Documents }, { module: 'wardrobe', Widget: Outfits }, { module: 'beauty', Widget: Beauty }, { module: 'night', Widget: Night }, { module: 'habits', Widget: Habits }, { module: 'shopping', Widget: Shopping }, { module: 'tomorrow', Widget: Tomorrow }];
