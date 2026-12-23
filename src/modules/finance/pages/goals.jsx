import { useState } from 'react';
import { PiggyBank, Plus } from 'lucide-react';
import { RecordForm } from '../../../shared/components/form/record-form.jsx';
import { RecordDialogs } from '../../../shared/components/record-page.jsx';
import { Button, Card, Empty, Modal, Progress, QueryState } from '../../../shared/components/ui/index.jsx';
import { api } from '../../../shared/lib/api.js';
import { formatDate } from '../../../shared/lib/dates.js';
import { formatMoney } from '../../../shared/lib/money.js';
import { useAction, useGet } from '../../../shared/lib/query.js';
import { useOpenRecord } from '../../../shared/lib/use-open.js';
import { useToday } from '../../auth/index.js';
import { newKey } from '../components/transaction-dialog.jsx';

function GoalCard({ goal: g, onEdit }) {
  const today = useToday();
  const [dialog, setDialog] = useState(null);
  const [key, setKey] = useState(newKey);
  const add = useAction((v) => api.post(`/finance/goals/${g.id}/contributions`, { ...v, id: key }), { success: 'Goal updated', silent: true });
  const percent = Math.round((g.savedAmount / g.targetAmount) * 100);
  return (
    <Card as="article" title={g.name} action={<Button size="sm" variant="ghost" onClick={onEdit}>Edit</Button>}>
      <p className="mb-2 text-sm"><strong className="text-xl">{formatMoney(g.savedAmount)}</strong> of {formatMoney(g.targetAmount)}</p><Progress value={percent} label={`${g.name} progress`} />
      <p className="mt-2 text-sm text-muted">{percent}% saved{g.targetDate && `, target ${formatDate(g.targetDate)}`}{percent >= 100 && '. Goal reached!'}</p>
      <div className="mt-3 flex gap-2"><Button size="sm" onClick={() => setDialog('add')}>Add money</Button><Button size="sm" variant="secondary" disabled={!g.savedAmount} onClick={() => setDialog('withdraw')}>Take out</Button></div>
      {g.contributions.length > 0 && <details className="mt-3 text-sm"><summary className="min-h-9 font-medium">History ({g.contributions.length})</summary><ul className="space-y-1.5 pt-1">{[...g.contributions].reverse().map((c) => <li key={c.id} className="flex justify-between gap-3 text-muted"><span>{formatDate(c.date)}{c.note && `, ${c.note}`}</span><span className="tabular-nums">{c.amount > 0 ? '+' : '−'}{formatMoney(Math.abs(c.amount))}</span></li>)}</ul></details>}
      {dialog && <Modal title={dialog === 'add' ? `Add to ${g.name}` : `Take out of ${g.name}`} description="This sets money aside in your plan. It doesn't change account balances; use a transfer if you move it." onClose={() => setDialog(null)}><RecordForm fields={[{ name: 'amount', label: 'Amount', type: 'money', required: true, half: true }, { name: 'date', label: 'Date', type: 'date', required: true, default: today, half: true }, { name: 'note', label: 'Note' }]} submitLabel={dialog === 'add' ? 'Add money' : 'Take out'} onCancel={() => setDialog(null)} onSubmit={async (v) => { await add.mutateAsync({ ...v, kind: dialog }); setKey(newKey()); setDialog(null); }} /></Modal>}
    </Card>
  );
}

export function Goals() {
  const state = useOpenRecord('/finance/goals');
  const query = useGet('/finance/goals');
  return (
    <>
      <div className="mb-4 flex justify-end"><Button icon={Plus} onClick={state.create}>Add goal</Button></div>
      <QueryState query={query} empty={<Card><Empty icon={PiggyBank} title="Save for something">Set a target amount and date, then record what you set aside.</Empty></Card>}>{(rows) => <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{rows.map((g) => <GoalCard key={g.id} goal={g} onEdit={() => state.open(g.id)} />)}</div>}</QueryState>
      <RecordDialogs state={state} path="/finance/goals" noun="goal" fields={[{ name: 'name', label: 'Goal', required: true, max: 100 }, { name: 'targetAmount', label: 'Target amount', type: 'money', required: true, half: true }, { name: 'targetDate', label: 'Target date', type: 'date', half: true }, { name: 'notes', label: 'Notes', type: 'textarea', max: 2000 }]} warning="Its contribution history is deleted too." />
    </>
  );
}
