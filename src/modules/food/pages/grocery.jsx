import { useState } from 'react';
import { ChevronLeft, ChevronRight, ShoppingBasket } from 'lucide-react';
import { Badge, Button, Card, Empty, IconButton, QueryState } from '../../../shared/components/ui/index.jsx';
import { api } from '../../../shared/lib/api.js';
import { cn } from '../../../shared/lib/cn.js';
import { addDays, relativeDay, startOfWeek } from '../../../shared/lib/dates.js';
import { useAction, useGet, useRemove } from '../../../shared/lib/query.js';
import { useToday } from '../../auth/index.js';
import { GroceryActions } from '../components/grocery-actions.jsx';
import { amount } from '../data.js';

export function Grocery() {
  const today = useToday();
  const [week, setWeek] = useState(startOfWeek(today));
  const range = { from: week, to: addDays(week, 6) };
  const query = useGet('/food/grocery', range);
  const pantry = useGet('/food/pantry');
  const [name, setName] = useState('');
  const add = useAction((n) => api.post('/food/pantry', { name: n }));
  const remove = useRemove('/food/pantry', null);
  const toggle = (r) => { const p = pantry.data?.find((x) => x.name.toLowerCase() === r.name.toLowerCase()); if (p) remove.mutate(p.id); else add.mutate(r.name); };
  return (
    <div className="grid items-start gap-4 lg:grid-cols-3">
      <Card className="lg:col-span-2" title={`Groceries, ${relativeDay(week, today)} to ${relativeDay(range.to, today)}`} action={<span className="flex"><IconButton label="Previous week" icon={ChevronLeft} onClick={() => setWeek(addDays(week, -7))} /><IconButton label="Next week" icon={ChevronRight} onClick={() => setWeek(addDays(week, 7))} /></span>}>
        <QueryState query={query} empty={<Empty icon={ShoppingBasket} title="Nothing to buy yet">Plan meals from recipes this week. Their ingredients are added up here.</Empty>}>{(rows) => (
          <><p className="mb-2 text-sm text-muted">Tick what you already have at home.</p>
            <ul>{rows.map((r) => <li key={`${r.name}${r.unit}`}><label className="flex min-h-11 items-center gap-3 border-b border-line/50 text-sm"><input type="checkbox" className="size-5 accent-sage-600" checked={r.inPantry} disabled={add.isPending || remove.isPending} onChange={() => toggle(r)} /><span className={cn('flex-1 font-medium', r.inPantry && 'text-muted line-through')}>{r.name}</span><span className="text-muted">{amount(r.quantity, r.unit)}</span></label></li>)}</ul>
            <GroceryActions range={range} rows={rows} /></>
        )}</QueryState>
      </Card>
      <Card title="In my kitchen">
        <form className="mb-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (name.trim()) add.mutate(name.trim(), { onSuccess: () => setName('') }); }}><input className="control" aria-label="Ingredient you have" placeholder="Ingredient you have" maxLength={100} value={name} onChange={(e) => setName(e.target.value)} /><Button type="submit" variant="secondary" loading={add.isPending}>Add</Button></form>
        <QueryState query={pantry} empty={<p className="text-sm text-muted">Items here are left off your shopping list.</p>}>{(rows) => <ul className="flex flex-wrap gap-2">{rows.map((p) => <li key={p.id}><Badge className="py-0 pr-0 pl-2.5 text-sm">{p.name}<button type="button" aria-label={`Remove ${p.name}`} className="grid size-9 place-items-center" onClick={() => remove.mutate(p.id)}>×</button></Badge></li>)}</ul>}</QueryState>
      </Card>
    </div>
  );
}
