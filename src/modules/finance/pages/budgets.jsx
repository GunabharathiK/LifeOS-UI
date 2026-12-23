import { useState } from 'react';
import { Copy, PiggyBank } from 'lucide-react';
import { Button, Card, Empty, Modal, Progress, QueryState } from '../../../shared/components/ui/index.jsx';
import { api } from '../../../shared/lib/api.js';
import { cn } from '../../../shared/lib/cn.js';
import { formatMonth, monthOf } from '../../../shared/lib/dates.js';
import { formatMoney, toInput, toMinor } from '../../../shared/lib/money.js';
import { useAction, useGet } from '../../../shared/lib/query.js';
import { useToday, useUser } from '../../auth/index.js';
import { useFinanceLists } from '../data.js';
import { MonthNav, budgetTone } from '../components/finance-parts.jsx';

function BudgetForm({ month, budget, onClose }) {
  const { categories, ready } = useFinanceLists();
  const [overall, setOverall] = useState(toInput(budget.overall?.limit));
  const [limits, setLimits] = useState(() => Object.fromEntries(budget.categories.map((c) => [c.categoryId, toInput(c.limit)])));
  const [error, setError] = useState(null);
  const save = useAction((b) => api.put(`/finance/budgets/${month}`, b), { success: 'Budget saved', silent: true });
  const total = Object.values(limits).reduce((s, v) => s + (toMinor(v) || 0), 0);
  const submit = async (e) => {
    e.preventDefault();
    const entries = Object.entries(limits).filter(([, v]) => v.trim());
    if ([overall, ...entries.map(([, v]) => v)].some((v) => v.trim() && !(toMinor(v) > 0))) { setError('Enter amounts like 3000 or 499.50'); return; }
    try { await save.mutateAsync({ overall: overall.trim() ? toMinor(overall) : null, limits: entries.map(([categoryId, v]) => ({ categoryId, amount: toMinor(v) })) }); onClose(); } catch (err) { setError(err.message); }
  };
  return (
    <Modal title={`Budget for ${formatMonth(month)}`} onClose={onClose}><form onSubmit={submit} noValidate className="space-y-4">
      <label className="block text-sm font-medium">Total for the month<input className="control mt-1.5" inputMode="decimal" value={overall} onChange={(e) => setOverall(e.target.value)} /></label>
      <fieldset><legend className="mb-2 text-sm font-medium">Limits by category (optional)</legend><div className="space-y-2">{ready && categories.filter((c) => c.kind === 'expense' && !c.parentId).map((c) => <label key={c.id} className="flex items-center gap-3 text-sm"><span className="flex-1">{c.name}</span><input className="control w-32" inputMode="decimal" value={limits[c.id] ?? ''} onChange={(e) => setLimits({ ...limits, [c.id]: e.target.value })} /></label>)}</div></fieldset>
      <p className="text-sm text-muted">Category limits add up to {formatMoney(total)}{toMinor(overall) > 0 && total > toMinor(overall) && ', more than the monthly total'}.</p>
      {error && <p role="alert" className="text-sm text-rose">{error}</p>}<div className="flex justify-end gap-2"><Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" loading={save.isPending}>Save budget</Button></div></form></Modal>
  );
}

const BudgetLine = ({ row, warn }) => (
  <div><div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-x-3 text-sm"><span className="font-medium">{row.name}</span><span className="text-muted tabular-nums">{formatMoney(row.spent)} of {formatMoney(row.limit)}, {row.percent}%</span></div><Progress value={row.percent} tone={budgetTone(row.percent, warn)} label={`${row.name} used`} /><p className={cn('mt-1 text-sm text-muted', row.remaining < 0 && 'font-medium text-rose')}>{row.remaining < 0 ? `${formatMoney(-row.remaining)} over the limit` : `${formatMoney(row.remaining)} left`}</p></div>
);

export function Budgets() {
  const [month, setMonth] = useState(monthOf(useToday()));
  const warn = useUser().preferences.budgetWarnPercent;
  const query = useGet(`/finance/budgets/${month}`);
  const [editing, setEditing] = useState(false);
  const copy = useAction(() => api.post(`/finance/budgets/${month}/copy`), { success: 'Budget copied' });
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2"><MonthNav month={month} onChange={setMonth} />{query.data?.exists && <Button onClick={() => setEditing(true)}>Edit budget</Button>}</div>
      <QueryState query={query} isEmpty={(b) => !b.exists} empty={<Card><Empty icon={PiggyBank} title={`No budget for ${formatMonth(month)}`} action={<div className="flex flex-wrap justify-center gap-2"><Button onClick={() => setEditing(true)}>Set a budget</Button><Button variant="secondary" icon={Copy} loading={copy.isPending} onClick={() => copy.mutate()}>Copy the last one</Button></div>}>Set a monthly total and limits by category. You'll be told at {warn}% and when you go over.</Empty></Card>}>{(b) => <div className="space-y-4">{b.overall && <Card><BudgetLine row={{ ...b.overall, name: 'Monthly total' }} warn={warn} /></Card>}{b.categories.length > 0 && <Card title="By category"><div className="grid gap-x-8 gap-y-6 sm:grid-cols-2">{b.categories.map((c) => <BudgetLine key={c.categoryId} row={c} warn={warn} />)}</div></Card>}</div>}</QueryState>
      {editing && query.data && <BudgetForm month={month} budget={query.data} onClose={() => setEditing(false)} />}
    </>
  );
}
