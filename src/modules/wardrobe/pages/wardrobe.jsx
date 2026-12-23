import { useState } from 'react';
import { Plus, Shirt } from 'lucide-react';
import { RecordDialogs } from '../../../shared/components/record-page.jsx';
import { Badge, Button, Card, Empty, QueryState } from '../../../shared/components/ui/index.jsx';
import { useGet } from '../../../shared/lib/query.js';
import { useOpenRecord } from '../../../shared/lib/use-open.js';
import { photoField } from '../../files/index.js';
import { Thumb } from '../components/outfit-summary.jsx';
import { CATEGORIES } from '../data.js';

const ITEM_FIELDS = [
  photoField(), { name: 'name', label: 'Name', required: true, max: 100 }, { name: 'category', label: 'Category', type: 'select', required: true, options: CATEGORIES, half: true }, { name: 'color', label: 'Colour', max: 50, half: true },
  { name: 'type', label: 'Type', max: 50, half: true, placeholder: 'Formal, linen, slim fit…' }, { name: 'brand', label: 'Brand', max: 50, half: true }, { name: 'available', label: 'Ready to wear', type: 'switch', default: true, hint: 'Turn off while it is in the wash or being repaired.' }, { name: 'notes', label: 'Notes', type: 'textarea', max: 2000 },
];

export function Wardrobe() {
  const state = useOpenRecord('/wardrobe/items');
  const query = useGet('/wardrobe/items');
  const [cat, setCat] = useState('');
  return (
    <>
      <div className="mb-4 flex flex-wrap justify-between gap-2"><select aria-label="Category" className="control w-auto" value={cat} onChange={(e) => setCat(e.target.value)}><option value="">All clothes</option>{CATEGORIES.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select><Button icon={Plus} onClick={state.create}>Add clothing</Button></div>
      <QueryState query={query} empty={<Card><Empty icon={Shirt} title="Your wardrobe is empty">Add your clothes with photos, then combine them into outfits.</Empty></Card>}>{(rows) => (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">{rows.filter((i) => !cat || i.category === cat).map((i) => (
          <li key={i.id}><button type="button" onClick={() => state.open(i.id)} className="w-full overflow-hidden rounded-2xl border border-line/70 bg-surface text-left hover:border-sage-300"><Thumb item={i} className="aspect-square h-auto w-full rounded-none" /><span className="block p-3"><span className="block truncate font-medium">{i.name}</span><span className="block truncate text-sm text-muted">{[i.color, i.type].filter(Boolean).join(', ') || CATEGORIES.find(([c]) => c === i.category)[1]}</span>{!i.available && <Badge tone="sun">Not available</Badge>}</span></button></li>
        ))}</ul>
      )}</QueryState>
      <RecordDialogs state={state} path="/wardrobe/items" noun="clothing" fields={ITEM_FIELDS} warning="It will be removed from your outfits too." />
    </>
  );
}
