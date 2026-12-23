import { useState } from 'react';
import { BookOpen, Plus } from 'lucide-react';
import { z } from 'zod';
import { Rows } from '../../../shared/components/form/controls.jsx';
import { RecordDialogs } from '../../../shared/components/record-page.jsx';
import { Button, Card, Empty, QueryState } from '../../../shared/components/ui/index.jsx';
import { useGet } from '../../../shared/lib/query.js';
import { useOpenRecord } from '../../../shared/lib/use-open.js';
import { fileUrl, photoField } from '../../files/index.js';
import { MEALS } from '../data.js';

const ingredientsField = {
  name: 'ingredients', label: 'Ingredients', type: 'items', addLabel: 'Add ingredient',
  convert: { toForm: (v) => (v ?? []).map((i) => ({ ...i, quantity: i.quantity ?? '' })), fromForm: (v) => v.filter((i) => i.name.trim()).map((i) => ({ name: i.name.trim(), unit: i.unit.trim(), quantity: i.quantity === '' ? null : Number(i.quantity) })) },
  rule: z.array(z.object({ name: z.string(), unit: z.string(), quantity: z.number('Quantities must be numbers').min(0, 'Quantities must be positive').nullable() })),
  render: ({ value, onChange }) => (
    <Rows value={value} onChange={onChange} addLabel="Add ingredient" blank={() => ({ name: '', quantity: '', unit: '' })} render={(r, set, i) => (
      <div className="grid grid-cols-[1fr_4.5rem_4.5rem] gap-1.5"><input className="control" aria-label={`Ingredient ${i + 1}`} placeholder="Ingredient" value={r.name} onChange={(e) => set({ ...r, name: e.target.value })} /><input className="control" type="number" min="0" step="any" aria-label={`Quantity ${i + 1}`} placeholder="Qty" value={r.quantity} onChange={(e) => set({ ...r, quantity: e.target.value })} /><input className="control" aria-label={`Unit ${i + 1}`} placeholder="Unit" list="units" maxLength={20} value={r.unit} onChange={(e) => set({ ...r, unit: e.target.value })} /></div>
    )} />
  ),
};

const RECIPE_FIELDS = [
  { name: 'name', label: 'Recipe name', required: true }, { name: 'meal', label: 'Usually for', type: 'select', options: MEALS, half: true }, { name: 'servings', label: 'Serves', type: 'number', required: true, min: 1, max: 100, default: 2, half: true },
  { name: 'cookMinutes', label: 'Cooking time (minutes)', type: 'number', max: 2880 }, ingredientsField, { name: 'steps', label: 'Steps', type: 'lines', addLabel: 'Add step' }, photoField(), { name: 'notes', label: 'Notes', type: 'textarea' },
];

export function Recipes() {
  const state = useOpenRecord('/food/recipes');
  const query = useGet('/food/recipes');
  const [q, setQ] = useState('');
  return (
    <>
      <div className="mb-4 flex flex-wrap justify-between gap-2"><input type="search" aria-label="Search recipes" placeholder="Search recipes or ingredients" className="control flex-1 sm:max-w-72" value={q} onChange={(e) => setQ(e.target.value)} /><Button icon={Plus} onClick={state.create}>Add recipe</Button></div>
      <QueryState query={query} empty={<Card><Empty icon={BookOpen} title="No recipes yet">Save recipes once, then reuse them in any week and get the grocery list for free.</Empty></Card>}>{(rows) => (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{rows.filter((r) => `${r.name} ${r.ingredients.map((i) => i.name).join(' ')}`.toLowerCase().includes(q.toLowerCase())).map((r) => (
          <li key={r.id}><button type="button" onClick={() => state.open(r.id)} className="flex w-full items-center gap-4 rounded-2xl border border-line/70 bg-surface p-3 text-left hover:border-sage-300"><span className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-xl bg-sage-50">{r.photoId ? <img src={fileUrl(r.photoId)} alt="" loading="lazy" className="size-full object-cover" /> : <BookOpen className="size-6 text-sage-500" aria-hidden />}</span><span className="min-w-0"><span className="block truncate font-medium">{r.name}</span><span className="block text-sm text-muted">Serves {r.servings}{r.cookMinutes ? `, ${r.cookMinutes} min` : ''}, {r.ingredients.length} ingredients</span></span></button></li>
        ))}</ul>
      )}</QueryState>
      <datalist id="units">{['g', 'kg', 'ml', 'l', 'cup', 'tbsp', 'tsp', 'pcs'].map((u) => <option key={u} value={u} />)}</datalist>
      <RecordDialogs state={state} path="/food/recipes" noun="recipe" fields={RECIPE_FIELDS} wide warning="Meals you already planned keep their name, but lose the ingredients." />
    </>
  );
}
