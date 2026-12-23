import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Receipt } from 'lucide-react';
import { Button, Card, Empty, QueryState } from '../../../shared/components/ui/index.jsx';
import { useGet } from '../../../shared/lib/query.js';
import { TYPE_NAMES, categoryOptions, useFinanceLists } from '../data.js';
import { TransactionDialog } from '../components/transaction-dialog.jsx';
import { TransactionRows } from '../components/finance-parts.jsx';

export function Transactions() {
  const [params, setParams] = useSearchParams();
  const lists = useFinanceLists();
  const [f, setF] = useState({ type: '', accountId: '', categoryId: '', from: '', to: '', q: '' });
  const [page, setPage] = useState(1);
  const query = useGet('/finance/transactions', { ...Object.fromEntries(Object.entries(f).filter(([, v]) => v)), page }, { placeholderData: (p) => p });
  const linked = useGet(params.get('open') ? `/finance/transactions/${params.get('open')}` : null);
  const [open, setOpen] = useState(null);
  const set = (k) => (e) => { setF({ ...f, [k]: e.target.value }); setPage(1); };
  const record = open ?? (params.get('open') ? linked.data : null);
  return (
    <>
      <div className="mb-4 grid grid-cols-2 gap-2 md:grid-cols-6">
        <input type="search" aria-label="Search transactions" placeholder="Search" className="control col-span-2 md:col-span-1" value={f.q} onChange={set('q')} />
        <select aria-label="Type" className="control" value={f.type} onChange={set('type')}><option value="">All types</option>{Object.entries(TYPE_NAMES).map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
        <select aria-label="Account" className="control" value={f.accountId} onChange={set('accountId')}><option value="">All accounts</option>{lists.accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select>
        <select aria-label="Category" className="control" value={f.categoryId} onChange={set('categoryId')}><option value="">All categories</option>{['expense', 'income'].map((k) => <optgroup key={k} label={TYPE_NAMES[k]}>{categoryOptions(lists.categories, k).map(([v, t]) => <option key={v} value={v}>{t}</option>)}</optgroup>)}</select>
        <input type="date" aria-label="From date" className="control" value={f.from} onChange={set('from')} /><input type="date" aria-label="To date" className="control" value={f.to} onChange={set('to')} />
      </div>
      <Card><QueryState query={query} isEmpty={(d) => !d.items.length} empty={<Empty icon={Receipt} title="No transactions here">Add income, an expense or a transfer, or upload a receipt.</Empty>}>{(d) => (
        <><TransactionRows items={d.items} onOpen={setOpen} />{d.pages > 1 && <div className="mt-3 flex items-center justify-between text-sm"><Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>Newer</Button><span className="text-muted">Page {d.page} of {d.pages}</span><Button size="sm" variant="secondary" disabled={page >= d.pages} onClick={() => setPage(page + 1)}>Older</Button></div>}</>
      )}</QueryState></Card>
      {record && <TransactionDialog key={record.id} record={record} onClose={() => { setOpen(null); setParams({}, { replace: true }); }} />}
    </>
  );
}
