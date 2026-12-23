import { useMemo } from 'react';
import { Landmark, Plus, RefreshCw } from 'lucide-react';
import { RecordDialogs } from '../../../shared/components/record-page.jsx';
import { Badge, Button, Card, Empty, IconButton, QueryState } from '../../../shared/components/ui/index.jsx';
import { api } from '../../../shared/lib/api.js';
import { cn } from '../../../shared/lib/cn.js';
import { formatMoney, toInput, toMinor } from '../../../shared/lib/money.js';
import { useAction, useGet } from '../../../shared/lib/query.js';
import { useOpenRecord } from '../../../shared/lib/use-open.js';
import { ACCOUNT_TYPES, accountType } from '../data.js';

const signedMoney = { toForm: (v) => (v ? `${v < 0 ? '-' : ''}${toInput(Math.abs(v))}` : ''), fromForm: (v) => { const s = String(v).trim(); return s === '' ? 0 : s.startsWith('-') ? -toMinor(s.slice(1)) : toMinor(s); } };

export function Accounts() {
  const state = useOpenRecord('/finance/accounts');
  const query = useGet('/finance/accounts');
  const rebuild = useAction((id) => api.post(`/finance/accounts/${id}/rebuild`), { success: (r) => (r.difference ? `Corrected by ${formatMoney(r.difference)}` : 'Balance matches every transaction') });
  const fields = useMemo(() => [
    { name: 'name', label: 'Account name', required: true, max: 60, placeholder: 'Salary account, Wallet…' }, { name: 'type', label: 'Type', type: 'select', required: true, options: ACCOUNT_TYPES, half: true }, { name: 'institution', label: 'Bank or provider', max: 80, half: true },
    { name: 'openingBalance', label: 'Opening balance', type: 'money', convert: signedMoney, hint: 'What it held before your first entry here. For a credit card, enter what you owe with a minus sign.' },
    { name: 'status', label: 'Status', type: 'select', required: true, default: 'active', options: [['active', 'Active'], ['closed', 'Closed']] }, { name: 'notes', label: 'Notes', type: 'textarea', max: 1000, hint: 'Never save PINs, CVVs, passwords or full card numbers.' },
  ], []);
  return (
    <>
      <div className="mb-4 flex justify-end"><Button icon={Plus} onClick={state.create}>Add account</Button></div>
      <QueryState query={query} empty={<Card><Empty icon={Landmark} title="No accounts yet">Add your bank, cash, UPI or cards to start tracking.</Empty></Card>}>{(rows) => <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{rows.map((a) => (
        <li key={a.id} className={cn('rounded-2xl border border-line/70 bg-surface p-4', a.status === 'closed' && 'opacity-60')}><div className="flex items-start justify-between"><button type="button" onClick={() => state.open(a.id)} className="min-w-0 text-left"><span className="block truncate font-semibold hover:underline">{a.name}</span><span className="text-sm text-muted">{[accountType(a.type), a.institution].filter(Boolean).join(', ')}</span></button><IconButton label={`Check balance of ${a.name}`} icon={RefreshCw} disabled={rebuild.isPending} onClick={() => rebuild.mutate(a.id)} /></div><p className={cn('mt-4 text-2xl font-semibold tabular-nums', a.currentBalance < 0 && 'text-rose')}>{formatMoney(a.currentBalance)}</p>{a.status === 'closed' && <Badge>Closed</Badge>}</li>
      ))}</ul>}</QueryState>
      <RecordDialogs state={state} path="/finance/accounts" noun="account" fields={fields} warning="Accounts with transactions can only be closed." />
    </>
  );
}
