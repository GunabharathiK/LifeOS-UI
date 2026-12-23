import { useState } from 'react';
import { Layers, Plus } from 'lucide-react';
import { RecordDialogs } from '../../../shared/components/record-page.jsx';
import { Badge, Button, Card, Empty, QueryState } from '../../../shared/components/ui/index.jsx';
import { cn } from '../../../shared/lib/cn.js';
import { formatDate } from '../../../shared/lib/dates.js';
import { useGet } from '../../../shared/lib/query.js';
import { useOpenRecord } from '../../../shared/lib/use-open.js';
import { photoField } from '../../files/index.js';
import { Thumb } from '../components/outfit-summary.jsx';
import { CATEGORIES, OCCASIONS, occasion } from '../data.js';

function ItemPicker({ value, onChange, items }) {
  if (!items.length) return <p className="text-sm text-muted">Add clothes in Wardrobe first, or use a photo of the whole outfit.</p>;
  return (
    <div className="max-h-64 space-y-3 overflow-y-auto rounded-lg border border-line p-3">{CATEGORIES.map(([cat, name]) => {
      const list = items.filter((i) => i.category === cat);
      return list.length > 0 && <div key={cat}><p className="mb-1 text-xs font-medium text-muted">{name}</p><div className="flex flex-wrap gap-2">{list.map((i) => {
        const on = value.includes(i.id);
        return <button key={i.id} type="button" aria-pressed={on} onClick={() => onChange(on ? value.filter((x) => x !== i.id) : [...value, i.id])} className={cn('flex min-h-11 items-center gap-2 rounded-xl border border-line pr-3 text-sm', on && 'border-sage-600 bg-sage-100 font-medium')}><Thumb item={i} className="size-10" />{i.name}</button>;
      })}</div></div>;
    })}</div>
  );
}

export function Combinations() {
  const state = useOpenRecord('/wardrobe/outfits');
  const query = useGet('/wardrobe/outfits');
  const items = useGet('/wardrobe/items');
  const worn = useGet('/wardrobe/worn');
  const [filter, setFilter] = useState('');
  const fields = [
    { name: 'name', label: 'Name', required: true, max: 100 }, { name: 'occasion', label: 'For', type: 'select', required: true, default: 'everyday', options: OCCASIONS },
    { name: 'itemIds', label: 'Items', type: 'files', render: (p) => <ItemPicker {...p} items={items.data ?? []} /> }, photoField('Photo of the whole outfit'), { name: 'notes', label: 'Notes', type: 'textarea', max: 2000 },
  ];
  return (
    <>
      <div className="mb-4 flex flex-wrap justify-between gap-2"><select aria-label="Collection" className="control w-auto" value={filter} onChange={(e) => setFilter(e.target.value)}><option value="">All outfits</option>{OCCASIONS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select><Button icon={Plus} onClick={state.create}>Add outfit</Button></div>
      <QueryState query={query} empty={<Card><Empty icon={Layers} title="No outfits yet">Combine clothes into outfits. Mark some for interviews to find them quickly.</Empty></Card>}>{(rows) => (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{rows.filter((o) => !filter || o.occasion === filter).map((o) => {
          const w = worn.data?.[o.id];
          return <li key={o.id}><button type="button" onClick={() => state.open(o.id)} className="h-full w-full rounded-2xl border border-line/70 bg-surface p-4 text-left hover:border-sage-300"><span className="flex items-center justify-between gap-2"><span className="truncate font-medium">{o.name}</span><Badge tone={o.occasion === 'interview' ? 'sun' : 'neutral'}>{occasion(o.occasion)}</Badge></span>
            <span className="my-3 flex flex-wrap gap-2">{o.photoId && <Thumb item={o} />}{o.itemIds.map((id) => items.data?.find((i) => i.id === id)).filter(Boolean).map((i) => <Thumb key={i.id} item={i} />)}</span><span className="text-sm text-muted">{w ? `Worn ${w.times} ${w.times === 1 ? 'time' : 'times'}, last on ${formatDate(w.last)}` : 'Not worn yet'}</span></button></li>;
        })}</ul>
      )}</QueryState>
      <RecordDialogs state={state} path="/wardrobe/outfits" noun="outfit" fields={fields} check={(v) => (!v.itemIds.length && !v.photoId ? { itemIds: 'Add at least one item or a photo' } : {})} />
    </>
  );
}
