import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ExternalLink, Pencil, Plus, ReceiptText, ShoppingBag, Undo2 } from 'lucide-react';
import { RecordForm } from '../../../shared/components/form/record-form.jsx';
import { RecordDialogs } from '../../../shared/components/record-page.jsx';
import { ActionMenu, Badge, Button, Card, Confirm, Empty, Modal, PageHeader, QueryState, SkeletonList, Tabs } from '../../../shared/components/ui/index.jsx';
import { api } from '../../../shared/lib/api.js';
import { relativeDay } from '../../../shared/lib/dates.js';
import { formatMoney } from '../../../shared/lib/money.js';
import { useAction, useGet } from '../../../shared/lib/query.js';
import { useOpenRecord } from '../../../shared/lib/use-open.js';
import { useToday } from '../../auth/index.js';
import { METHODS, categoryOptions, useFinanceLists } from '../../finance/index.js';

const LISTS = [['grocery', 'Groceries', 'groceries'], ['skincare', 'Skincare', 'beauty'], ['clothing', 'Clothing', 'clothing'], ['household', 'Household', 'shopping'], ['wishlist', 'Wishlist', 'shopping']];
const FIELDS = [{ name: 'name', label: 'Item', required: true, max: 150 }, { name: 'list', label: 'List', type: 'select', required: true, options: LISTS.map(([k, l]) => [k, l]), half: true }, { name: 'estimatedPrice', label: 'Estimated price', type: 'money', half: true }, { name: 'quantity', label: 'Quantity', type: 'number', half: true }, { name: 'unit', label: 'Unit', max: 20, half: true }, { name: 'url', label: 'Link', type: 'url' }, { name: 'notes', label: 'Notes', type: 'textarea', max: 2000 }];

/** Marks an item as bought. The expense is a separate choice and is off until the person turns it on. */
function BoughtDialog({ item, onlyExpense, onClose }) {
  const today = useToday();
  const lists = useFinanceLists();
  const [duplicate, setDuplicate] = useState(false);
  const buy = useAction((body) => api.post(`/shopping/${item.id}/purchase`, body), { silent: true, success: (r) => (r.transactionId ? 'Bought, and added to your expenses' : 'Marked as bought') });
  const active = lists.accounts.filter((a) => a.status === 'active');
  const wants = (v) => onlyExpense || v.asExpense;
  const key = LISTS.find(([k]) => k === item.list)[2];
  const fields = [
    { name: 'actualPrice', label: 'Price paid', type: 'money', half: true, required: onlyExpense }, { name: 'purchaseDate', label: 'Bought on', type: 'date', required: true, half: true },
    ...(active.length ? [
      ...(onlyExpense ? [] : [{ name: 'asExpense', label: 'Also record as an expense', type: 'switch' }]),
      { name: 'accountId', label: 'Paid from', type: 'select', required: true, options: active.map((a) => [a.id, a.name]), half: true, when: wants }, { name: 'categoryId', label: 'Category', type: 'select', required: true, options: categoryOptions(lists.categories, 'expense'), half: true, when: wants },
      { name: 'paymentMethod', label: 'Payment method', type: 'select', options: METHODS, when: wants },
    ] : []),
  ];
  const submit = async ({ actualPrice, purchaseDate, asExpense, ...expense }) => {
    try { await buy.mutateAsync({ actualPrice, purchaseDate, ...((onlyExpense || asExpense) && { expense: { ...expense, allowDuplicate: duplicate } }) }); onClose(); }
    catch (err) { if (err.code === 'POSSIBLE_DUPLICATE') setDuplicate(true); throw err; }
  };
  return (
    <Modal title={onlyExpense ? `Record ${item.name} as an expense` : `Bought ${item.name}?`} onClose={onClose}>
      {!lists.ready ? <SkeletonList rows={2} /> : onlyExpense && !active.length ? <p className="text-sm">Add an account first. <Link className="font-semibold text-sage-700 underline" to="/finance/accounts?new=1">Add account</Link></p> : (
        <RecordForm fields={fields} onCancel={onClose} submitLabel={duplicate ? 'Record anyway' : onlyExpense ? 'Record expense' : 'Mark as bought'} onSubmit={submit}
          check={(v) => (wants(v) && !v.actualPrice ? { actualPrice: 'Enter what you paid to record an expense' } : {})}
          record={{ actualPrice: item.actualPrice ?? item.estimatedPrice, purchaseDate: item.purchaseDate ?? today, accountId: active.length === 1 ? active[0].id : null, categoryId: lists.categories.find((c) => c.kind === 'expense' && c.key === key)?.id }} />
      )}
    </Modal>
  );
}
function Item({ item, today, onBuy, onExpense, onEdit, onUndo }) {
  const bought = item.status === 'purchased';
  const amount = item.quantity === null ? '' : `${item.quantity} ${item.unit}`.trim();
  return (
    <li className="flex min-h-14 items-center gap-3 border-b border-line/50 py-1.5 last:border-0">
      <button type="button" role="checkbox" aria-checked={bought} aria-label={`${item.name}, bought`} onClick={bought ? onUndo : onBuy} className="grid size-11 shrink-0 place-items-center sm:size-9"><span className={bought ? 'grid size-5 place-items-center rounded-full bg-sage-600 text-xs text-white' : 'size-5 rounded-full border-2 border-muted/60'}>{bought && '✓'}</span></button>
      <div className="min-w-0 flex-1"><p className={bought ? 'truncate text-sm font-medium text-muted' : 'truncate text-sm font-medium'}>{item.name}{amount && <span className="ml-2 font-normal text-muted">{amount}</span>}</p>
        {(bought || item.notes) && <p className="truncate text-sm text-muted">{bought ? `Bought ${relativeDay(item.purchaseDate, today).toLowerCase()}` : item.notes}</p>}</div>
      {item.transactionId && <Link to={`/finance/transactions?open=${item.transactionId}`}><Badge tone="sage">Expense</Badge></Link>}
      <span className="shrink-0 text-sm tabular-nums">{bought ? item.actualPrice !== null && formatMoney(item.actualPrice) : item.estimatedPrice !== null && <span className="text-muted">about {formatMoney(item.estimatedPrice)}</span>}</span>
      <ActionMenu label={`Actions for ${item.name}`} items={[{ label: 'Edit', icon: Pencil, onSelect: onEdit }, item.url && { label: 'Open link', icon: ExternalLink, onSelect: () => window.open(item.url, '_blank', 'noopener,noreferrer') }, bought && !item.transactionId && { label: 'Record as expense', icon: ReceiptText, onSelect: onExpense }, bought && { label: 'Put back on the list', icon: Undo2, onSelect: onUndo }]} />
    </li>
  );
}
export function ShoppingPage() {
  const today = useToday();
  const [params, setParams] = useSearchParams();
  const list = LISTS.some(([k]) => k === params.get('list')) ? params.get('list') : 'grocery';
  const state = useOpenRecord('/shopping');
  const query = useGet('/shopping', { list });
  const [name, setName] = useState('');
  const [dialog, setDialog] = useState(null); // { kind: buy | expense | undo, item }
  const add = useAction((n) => api.post('/shopping', { name: n, list }));
  const undo = useAction(({ id, removeExpense }) => api.post(`/shopping/${id}/undo`, { removeExpense }), { success: 'Back on the list', onSuccess: () => setDialog(null) });
  const rows = (items, status) => items.filter((i) => i.status === status);
  const row = (i) => <Item key={i.id} item={i} today={today} onBuy={() => setDialog({ kind: 'buy', item: i })} onExpense={() => setDialog({ kind: 'expense', item: i })} onEdit={() => state.open(i.id)} onUndo={() => (i.transactionId ? setDialog({ kind: 'undo', item: i }) : undo.mutate({ id: i.id, removeExpense: false }))} />;
  return (
    <>
      <PageHeader title="Shopping & Essentials"><Button icon={Plus} onClick={state.create}>Add item</Button></PageHeader>
      <Tabs label="Shopping lists" className="mb-4 sm:w-fit" tabs={LISTS.map(([k, l]) => [k, l])} value={list} onChange={(k) => setParams({ list: k })} />
      <Card>
        <form className="mb-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (name.trim()) add.mutate(name.trim(), { onSuccess: () => setName('') }); }}><input className="control" aria-label="Quick add" placeholder={list === 'wishlist' ? 'Something you would like' : 'Something you need'} maxLength={150} value={name} onChange={(e) => setName(e.target.value)} /><Button type="submit" variant="secondary" loading={add.isPending}>Add</Button></form>
        <QueryState query={query} empty={<Empty icon={ShoppingBag} title={list === 'wishlist' ? 'Nothing on your wishlist' : 'This list is empty'}>{list === 'wishlist' ? 'Keep ideas here. Nothing counts as spending until you buy it.' : list === 'grocery' ? 'Type an item above, or add a week of ingredients from Food & Cooking.' : 'Type an item above to start.'}</Empty>}>{(items) => {
          const needed = rows(items, 'needed'); const bought = rows(items, 'purchased'); const total = needed.reduce((s, i) => s + (i.estimatedPrice ?? 0), 0);
          return (
            <>
              {needed.length ? <ul>{needed.map(row)}</ul> : <p className="py-6 text-center text-sm text-muted">Everything here is bought</p>}
              {total > 0 && <p className="mt-3 flex justify-between text-sm font-semibold"><span>Estimated total</span><span className="tabular-nums">{formatMoney(total)}</span></p>}
              {bought.length > 0 && <details className="mt-5"><summary className="min-h-10 cursor-pointer text-sm font-semibold">Bought ({bought.length}), {formatMoney(bought.reduce((s, i) => s + (i.actualPrice ?? 0), 0))}</summary><ul>{bought.map(row)}</ul></details>}
            </>
          );
        }}</QueryState>
      </Card>
      {dialog?.kind === 'undo' && (
        <Confirm title="Put it back on the list?" confirmLabel="Remove the expense too" loading={undo.isPending} onClose={() => setDialog(null)} onConfirm={() => undo.mutate({ id: dialog.item.id, removeExpense: true })}>
          This purchase is recorded as an expense. Removing it returns {formatMoney(dialog.item.actualPrice)} to the account.<Button size="sm" variant="secondary" className="mt-3" onClick={() => undo.mutate({ id: dialog.item.id, removeExpense: false })}>Keep the expense</Button>
        </Confirm>
      )}
      {['buy', 'expense'].includes(dialog?.kind) && <BoughtDialog key={dialog.item.id} item={dialog.item} onlyExpense={dialog.kind === 'expense'} onClose={() => setDialog(null)} />}
      <RecordDialogs state={state} path="/shopping" noun="item" fields={FIELDS} defaults={{ list }} warning="If you recorded it as an expense, the expense stays in Finance." />
    </>
  );
}
