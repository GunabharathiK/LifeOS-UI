import { ColumnChart, RankedBars, SERIES } from '../../../shared/components/charts.jsx';
import { Card, QueryState, Skeleton } from '../../../shared/components/ui/index.jsx';
import { formatMonth } from '../../../shared/lib/dates.js';
import { formatMoney } from '../../../shared/lib/money.js';
import { useGet } from '../../../shared/lib/query.js';
import { Stat } from './finance-parts.jsx';

const change = (now, before) => (before ? `${now >= before ? 'Up' : 'Down'} ${Math.abs(Math.round(((now - before) / before) * 100))}% on the period before` : 'Nothing in the period before to compare');

export function FinanceReport({ from, to }) {
  const query = useGet('/finance/reports', { from, to }, { placeholderData: (p) => p });
  const short = (m) => formatMonth(m).replace(/(\w{3})\w* (\d{4})/, '$1 $2');
  return (
    <QueryState query={query} loading={<Skeleton className="h-96" />}>{(r) => (
      <div className="space-y-4">
        <Card><dl className="grid grid-cols-2 gap-5 lg:grid-cols-4"><Stat label="Income" value={formatMoney(r.income)} note={change(r.income, r.previous.income)} /><Stat label="Expenses" value={formatMoney(r.expenses)} note={change(r.expenses, r.previous.expenses)} /><Stat label="Net" value={formatMoney(r.net)} /><Stat label="Savings rate" value={r.savingsRate === null ? 'No income' : `${r.savingsRate}%`} note="Share of income not spent" /></dl></Card>
        <Card><ColumnChart title="Income and expenses by month" data={r.months.map((m) => ({ ...m, label: short(m.month) }))} labelKey="label" labelName="Month" format={(v) => formatMoney(v)} axisFormat={(v) => formatMoney(v, { compact: true })} series={[{ key: 'income', name: 'Income', color: SERIES.income }, { key: 'expenses', name: 'Expenses', color: SERIES.expenses }]} /></Card>
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <Card title="Spending by category">{r.categories.length ? <RankedBars rows={r.categories.map((c) => ({ name: c.name, value: c.total, note: `${c.percent}%` }))} format={(v) => formatMoney(v)} /> : <p className="text-sm text-muted">No spending in this period</p>}</Card>
          <div className="space-y-4">
            <Card title="Budget used">{r.budgets.length ? <RankedBars max={100} rows={r.budgets.map((b) => ({ name: short(b.month), value: b.percent, note: `${formatMoney(b.spent)} of ${formatMoney(b.limit)}` }))} format={(v) => `${v}%`} /> : <p className="text-sm text-muted">No budgets in this period</p>}</Card>
            <Card title="Account balances now"><ul className="space-y-2 text-sm">{r.accounts.map((a) => <li key={a.id} className="flex justify-between"><span>{a.name}</span><span className="font-semibold tabular-nums">{formatMoney(a.balance)}</span></li>)}</ul></Card>
          </div>
        </div>
      </div>
    )}</QueryState>
  );
}
