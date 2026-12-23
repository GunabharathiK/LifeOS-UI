import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Landmark } from 'lucide-react';
import { RecordForm } from '../../../shared/components/form/record-form.jsx';
import { Badge, Button, Card, Empty, Modal, Progress, QueryState, Skeleton } from '../../../shared/components/ui/index.jsx';
import { api } from '../../../shared/lib/api.js';
import { cn } from '../../../shared/lib/cn.js';
import { formatDate, formatMonth, monthOf, relativeDay } from '../../../shared/lib/dates.js';
import { formatMoney } from '../../../shared/lib/money.js';
import { useAction, useGet } from '../../../shared/lib/query.js';
import { useToday, useUser } from '../../auth/index.js';
import { TransactionDialog } from '../components/transaction-dialog.jsx';
import { MonthNav, budgetTone, TransactionRows, Stat } from '../components/finance-parts.jsx';

function Upcoming({ items }) {
  const today = useToday();
  const [paying, setPaying] = useState(null);
  const post = useAction(({ recurringId, date, amount }) => api.post(`/finance/recurring/${recurringId}/post`, { date, amount }), { success: 'Recorded', silent: true });
  const skip = useAction((i) => api.put(`/tasks/${i.taskId}/status`, { date: i.date, status: 'skipped' }), { success: 'Skipped' });
  return (
    <>
      <ul className="divide-y divide-line/60">{items.map((i) => (
        <li key={`${i.recurringId}${i.date}`} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm"><span className="min-w-0 flex-1 basis-32"><span className="block truncate font-medium">{i.title}</span><span className={cn('text-muted', i.overdue && 'font-medium text-rose')}>{relativeDay(i.date, today)}{i.overdue && ', overdue'}</span></span><span className="font-semibold tabular-nums">{formatMoney(i.amount)}</span>
          {i.autoPost ? <Badge>Automatic</Badge> : <><Button size="sm" variant="secondary" onClick={() => setPaying(i)}>{i.type === 'income' ? 'Received' : 'Paid'}</Button><Button size="sm" variant="ghost" onClick={() => skip.mutate(i)}>Skip</Button></>}</li>
      ))}</ul>
      {paying && <Modal title={`Record ${paying.title}`} description={`Due ${formatDate(paying.date)}. This changes your account balance.`} onClose={() => setPaying(null)}><RecordForm fields={[{ name: 'amount', label: 'Amount', type: 'money', required: true }]} record={paying} submitLabel="Record" onCancel={() => setPaying(null)} onSubmit={async (v) => { await post.mutateAsync({ ...paying, amount: v.amount }); setPaying(null); }} /></Modal>}
    </>
  );
}

export function Overview() {
  const today = useToday();
  const user = useUser();
  const [month, setMonth] = useState(monthOf(today));
  const query = useGet('/finance/overview', { month });
  const [open, setOpen] = useState(null);
  return (
    <>
      <div className="mb-3 flex justify-start"><MonthNav month={month} onChange={setMonth} /></div>
      <QueryState query={query} loading={<Skeleton className="h-96" />}>{(d) => (d.accounts.length === 0 && d.recent.length === 0 ? <Card><Empty icon={Landmark} title="Start with your accounts" action={<Link to="/finance/accounts?new=1" className="inline-flex min-h-10 items-center rounded-lg bg-sage-600 px-4 text-sm font-semibold text-white">Add an account</Link>}>Add your bank, UPI, cash or cards with what they hold now. Income and expenses then keep the balances up to date.</Empty></Card> : (
        <div className="grid items-start gap-4 lg:grid-cols-3">
          <div className="space-y-4 lg:col-span-2">
            <Card><dl className="grid grid-cols-2 gap-5 sm:grid-cols-3"><Stat label="Income" value={formatMoney(d.income)} /><Stat label="Expenses" value={formatMoney(d.expenses)} /><Stat label="Net" value={formatMoney(d.net)} /><Stat label="Available now" value={formatMoney(d.available)} note={d.owed > 0 && `${formatMoney(d.owed)} owed on cards`} /><Stat label="Set aside in goals" value={formatMoney(d.savings)} /></dl></Card>
            <Card title="Budget" action={<Link to="/finance/budgets" className="text-sm font-medium text-sage-700 underline">Manage</Link>}>{d.budget ? <><div className="mb-2 flex flex-wrap justify-between gap-2 text-sm"><span><strong className="text-base">{formatMoney(d.budget.spent)}</strong> of {formatMoney(d.budget.limit)}</span><span className={cn(d.budget.remaining < 0 && 'font-medium text-rose')}>{d.budget.remaining < 0 ? `${formatMoney(-d.budget.remaining)} over` : `${formatMoney(d.budget.remaining)} left`}</span></div><Progress value={d.budget.percent} tone={budgetTone(d.budget.percent, user.preferences.budgetWarnPercent)} label="Monthly budget used" /></> : <p className="text-sm text-muted">No budget for {formatMonth(month)}</p>}</Card>
            <Card title="Recent transactions" action={<Link to="/finance/transactions" className="text-sm font-medium text-sage-700 underline">See all</Link>}>{d.recent.length ? <TransactionRows items={d.recent} onOpen={setOpen} /> : <p className="text-sm text-muted">Nothing recorded yet</p>}</Card>
          </div>
          <div className="space-y-4">
            <Card title="Upcoming payments" action={<Link to="/finance/recurring" className="text-sm font-medium text-sage-700 underline">Manage</Link>}>{d.upcoming.length ? <Upcoming items={d.upcoming.slice(0, 6)} /> : <p className="text-sm text-muted">Nothing due in the next 30 days</p>}</Card>
            <Card title="Accounts" action={<Link to="/finance/accounts" className="text-sm font-medium text-sage-700 underline">Manage</Link>}><ul className="space-y-2.5 text-sm">{d.accounts.map((a) => <li key={a.id} className="flex justify-between gap-3"><span className="truncate">{a.name}</span><span className={cn('font-semibold tabular-nums', a.currentBalance < 0 && 'text-rose')}>{formatMoney(a.currentBalance)}</span></li>)}</ul></Card>
          </div>
        </div>
      ))}</QueryState>
      {open && <TransactionDialog record={open} onClose={() => setOpen(null)} />}
    </>
  );
}
