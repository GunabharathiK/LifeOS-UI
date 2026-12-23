import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Download, Printer } from 'lucide-react';
import { ColumnChart, RankedBars, SERIES, TrendChart } from '../../../shared/components/charts.jsx';
import { apiUrl } from '../../../shared/lib/api.js';
import { Button, Card, Empty, PageHeader, QueryState, Skeleton, Tabs } from '../../../shared/components/ui/index.jsx';
import { addDays, addMonths, formatDate, formatMonth, monthOf, startOfWeek } from '../../../shared/lib/dates.js';
import { useGet } from '../../../shared/lib/query.js';
import { useToday } from '../../auth/index.js';
import { STATUSES, RESULTS } from '../../career/index.js';
import { FinanceReport } from '../../finance/index.js';

const SECTIONS = [['tasks', 'Tasks'], ['habits', 'Habits'], ['career', 'Career'], ['food', 'Food'], ['finance', 'Money']];
const presets = (today) => ({ week: ['This week', startOfWeek(today), today], month: ['This month', `${monthOf(today)}-01`, today], days30: ['Last 30 days', addDays(today, -29), today], months3: ['Last 3 months', `${addMonths(monthOf(today), -2)}-01`, today], year: ['This year', `${today.slice(0, 4)}-01-01`, today] });
const pct = (v) => (v === null ? 'No data' : `${v}%`);
const Figures = ({ items }) => <Card><dl className="grid grid-cols-2 gap-5 lg:grid-cols-4">{items.map(([label, value, note]) => <div key={label}><dt className="text-sm text-muted">{label}</dt><dd className="text-xl font-semibold tabular-nums">{value}</dd>{note && <dd className="text-sm text-muted">{note}</dd>}</div>)}</dl></Card>;
const Nothing = ({ children }) => <Card><Empty title="Nothing in this period">{children}</Empty></Card>;
const short = (d) => formatDate(d).replace(/ \d{4}$/, '');

function Tasks({ t }) {
  if (!t.total && !t.skipped) return <Nothing>Complete tasks in your planner and they will be counted here.</Nothing>;
  const best = [...t.daily].filter((d) => d.completed).sort((a, b) => b.completed - a.completed)[0];
  const rate = { labelName: 'Period', domain: [0, 100], format: (v) => `${v}%`, series: [{ key: 'percent', name: 'Tasks completed', color: SERIES.single }] };
  return (
    <div className="space-y-4">
      <Figures items={[['Completion rate', pct(t.percent)], ['Completed', `${t.completed} of ${t.total}`], ['Skipped', t.skipped, 'Not counted against you'], ['Best day', best ? short(best.date) : 'None yet', best && `${best.completed} completed`]]} />
      {t.daily.length <= 62 && <Card><ColumnChart title="Completed each day" labelKey="label" labelName="Day" data={t.daily.map((d) => ({ ...d, label: short(d.date) }))} series={[{ key: 'completed', name: 'Completed', color: SERIES.single }]} /></Card>}
      <div className="grid items-start gap-4 lg:grid-cols-2">
        {t.weekly.length > 1 && <Card><TrendChart title="Weekly productivity" labelKey="label" data={t.weekly.map((w) => ({ ...w, label: `Week of ${short(w.key)}` }))} {...rate} /></Card>}
        {t.monthly.length > 1 && <Card><TrendChart title="Monthly productivity" labelKey="label" data={t.monthly.map((m) => ({ ...m, label: formatMonth(m.key) }))} {...rate} /></Card>}
        {t.categories.length > 0 && <Card title="By category"><RankedBars max={100} rows={t.categories.map((c) => ({ name: c.name, value: c.percent, note: `${c.completed} of ${c.total}` }))} format={pct} /></Card>}
      </div>
    </div>
  );
}
const Habits = ({ rows }) => (rows.length ? <Card title="Consistency"><RankedBars max={100} rows={[...rows].sort((a, b) => b.percent - a.percent).map((h) => ({ name: h.name, value: h.percent, note: `${h.done} of ${h.due}` }))} format={pct} /></Card> : <Nothing>Add a habit and its consistency will show here.</Nothing>);
function Career({ c }) {
  if (!c.applications.total && !c.interviews.total && !c.assessments.total) return <Nothing>Applications, interviews and assessments will be counted here.</Nothing>;
  const { byResult } = c.interviews; const decided = (byResult.passed ?? 0) + (byResult.rejected ?? 0);
  return (
    <div className="space-y-4">
      <Figures items={[['Applications', c.applications.total], ['Interviews', c.interviews.total], ['Assessments', c.assessments.total], ['Interviews passed', decided ? `${Math.round(((byResult.passed ?? 0) / decided) * 100)}%` : 'No results yet', decided ? `${byResult.passed ?? 0} of ${decided} decided` : null]]} />
      <div className="grid items-start gap-4 lg:grid-cols-2">
        {c.applications.total > 0 && <Card title="Applications by status now"><RankedBars rows={STATUSES.filter(([k]) => c.applications.byStatus[k]).map(([k, name]) => ({ name, value: c.applications.byStatus[k] }))} /></Card>}
        {c.interviews.total > 0 && <Card title="Interview outcomes"><RankedBars rows={Object.entries(byResult).map(([k, value]) => ({ name: RESULTS[k][0], value }))} /></Card>}
      </div>
    </div>
  );
}
const Food = ({ f }) => (f.meals ? <Figures items={[['Planning consistency', pct(f.percent)], ['Days with a plan', `${f.daysPlanned} of ${f.days}`], ['Meals planned', f.meals]]} /> : <Nothing>Plan a meal and your planning consistency will show here.</Nothing>);

export function ReportsPage() {
  const today = useToday();
  const all = presets(today);
  const [params, setParams] = useSearchParams();
  const section = SECTIONS.some(([k]) => k === params.get('section')) ? params.get('section') : 'tasks';
  const [preset, setPreset] = useState('month');
  const [range, setRange] = useState({ from: all.month[1], to: all.month[2] });
  const query = useGet(section === 'finance' ? null : '/reports', range, { placeholderData: (p) => p });
  const pick = (k) => { setPreset(k); if (k !== 'custom') setRange({ from: all[k][1], to: all[k][2] }); };
  const setDay = (k) => (e) => { const v = e.target.value; if (!v) return; setPreset('custom'); setRange((r) => { const n = { ...r, [k]: v }; return n.from <= n.to ? n : { from: v, to: v }; }); };
  return (
    <>
      <PageHeader title="Reports & Insights">
        <span className="contents print:hidden"><Button variant="secondary" icon={Printer} onClick={() => window.print()}>Print</Button>
          <a download href={apiUrl(`/reports/export/${section}?from=${range.from}&to=${range.to}`)} className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-line bg-surface px-4 text-sm font-semibold hover:bg-sand/60 sm:min-h-10"><Download className="size-4" aria-hidden />Export CSV</a></span>
      </PageHeader>
      <div className="mb-4 flex flex-wrap items-center gap-2 print:hidden">
        <select aria-label="Period" className="control w-auto" value={preset} onChange={(e) => pick(e.target.value)}>{Object.entries(all).map(([k, [label]]) => <option key={k} value={k}>{label}</option>)}<option value="custom">Custom dates</option></select>
        <input type="date" aria-label="From date" className="control w-auto" value={range.from} onChange={setDay('from')} /><span className="text-muted">to</span><input type="date" aria-label="To date" className="control w-auto" value={range.to} onChange={setDay('to')} />
      </div>
      <p className="mb-4 hidden print:block">{SECTIONS.find(([k]) => k === section)[1]}, {formatDate(range.from)} to {formatDate(range.to)}</p>
      <Tabs label="Report" className="mb-4 sm:w-fit print:hidden" tabs={SECTIONS} value={section} onChange={(k) => setParams({ section: k })} />
      {section === 'finance' ? <FinanceReport {...range} /> : (
        <QueryState query={query} loading={<Skeleton className="h-80" />}>{(r) => ({ tasks: <Tasks t={r.tasks} />, habits: <Habits rows={r.habits} />, career: <Career c={r.career} />, food: <Food f={r.food} /> })[section]}</QueryState>
      )}
    </>
  );
}
