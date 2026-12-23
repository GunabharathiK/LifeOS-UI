import { useState } from 'react';
import { Plus, Repeat } from 'lucide-react';
import { RecordDialogs } from '../../../shared/components/record-page.jsx';
import { Badge, Button, Card, Empty, QueryState } from '../../../shared/components/ui/index.jsx';
import { describeRecurrence } from '../../../shared/lib/dates.js';
import { formatMoney } from '../../../shared/lib/money.js';
import { useGet } from '../../../shared/lib/query.js';
import { useOpenRecord } from '../../../shared/lib/use-open.js';
import { useToday } from '../../auth/index.js';
import { METHODS, categoryOptions, useFinanceLists } from '../data.js';

export function Recurring() {
  const today = useToday();
  const state = useOpenRecord('/finance/recurring');
  const lists = useFinanceLists();
  const query = useGet('/finance/recurring');
  const kindOf = (state.record.data ?? {}).type;
  const [kind, setKind] = useState('expense');
  const type = kindOf ?? kind;
  const fields = [
    { name: 'title', label: 'Title', required: true, max: 150, placeholder: 'Rent, salary, mobile recharge…' }, { name: 'amount', label: 'Amount', type: 'money', required: true, half: true }, { name: 'date', label: 'First date', type: 'date', required: true, half: true, default: today },
    { name: 'categoryId', label: 'Category', type: 'select', required: true, options: categoryOptions(lists.categories, type), half: true }, { name: 'accountId', label: type === 'income' ? 'Received in' : 'Paid from', type: 'select', required: true, half: true, options: lists.accounts.filter((a) => a.status === 'active').map((a) => [a.id, a.name]) },
    ...(type === 'expense' ? [{ name: 'paymentMethod', label: 'Payment method', type: 'select', options: METHODS }] : []), { name: 'recurrence', label: 'Repeat', type: 'recurrence', default: { freq: 'monthly' } }, { name: 'reminders', label: 'Remind me', type: 'reminders', default: [1440] },
    { name: 'autoPost', label: 'Record automatically on the day', type: 'switch', hint: 'For fixed amounts. Otherwise you confirm each one.' }, { name: 'active', label: 'Active', type: 'switch', default: true }, { name: 'notes', label: 'Notes', type: 'textarea', max: 2000 },
  ];
  const start = (k) => { setKind(k); state.create(); };
  return (
    <>
      <div className="mb-4 flex flex-wrap justify-end gap-2"><Button variant="secondary" icon={Plus} onClick={() => start('income')}>Add income</Button><Button icon={Plus} onClick={() => start('expense')}>Add payment</Button></div>
      <Card><QueryState query={query} empty={<Empty icon={Repeat} title="No recurring payments">Add rent, subscriptions, recharges or your salary. They appear in your calendar with a reminder.</Empty>}>{(rows) => <ul className="divide-y divide-line/60">{rows.map((r) => <li key={r.id}><button type="button" onClick={() => state.open(r.id)} className="flex min-h-14 w-full items-center justify-between gap-3 py-2 text-left text-sm"><span className="min-w-0"><span className="block truncate font-medium">{r.title}</span><span className="text-muted">{describeRecurrence(r.recurrence)}, {r.autoPost ? 'recorded automatically' : 'you confirm'}</span></span><span className="flex items-center gap-2">{!r.active && <Badge>Paused</Badge>}<span className="font-semibold tabular-nums">{r.type === 'income' ? '+' : '−'}{formatMoney(r.amount)}</span></span></button></li>)}</ul>}</QueryState></Card>
      {lists.ready && <RecordDialogs state={state} path="/finance/recurring" noun={type === 'income' ? 'recurring income' : 'recurring payment'} fields={fields} transform={(v) => ({ ...v, type })} warning="Transactions already recorded are kept." />}
    </>
  );
}
