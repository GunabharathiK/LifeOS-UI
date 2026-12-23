import { useState } from 'react';
import { ChevronLeft, ChevronRight, Copy, Plus, Trash2 } from 'lucide-react';
import { RecordDialog } from '../../../shared/components/form/record-form.jsx';
import { Button, IconButton, QueryState } from '../../../shared/components/ui/index.jsx';
import { api } from '../../../shared/lib/api.js';
import { cn } from '../../../shared/lib/cn.js';
import { addDays, formatTime, relativeDay, startOfWeek, weekDays } from '../../../shared/lib/dates.js';
import { useAction, useGet, useRemove } from '../../../shared/lib/query.js';
import { useOpenRecord } from '../../../shared/lib/use-open.js';
import { useToday } from '../../auth/index.js';
import { MEALS, amount } from '../data.js';

function MealDialog({ slot, recipes, onClose }) {
  const remove = useRemove('/food/meals', 'Meal removed');
  const fields = [
    { name: 'recipeId', label: 'Recipe', type: 'select', placeholder: 'No recipe', options: recipes.map((r) => [r.id, r.name]), onChange: (id, set) => { const r = recipes.find((x) => x.id === id); if (r) { set('title', r.name); set('servings', r.servings); } } },
    { name: 'title', label: 'Dish', required: true }, { name: 'servings', label: 'People', type: 'number', required: true, min: 1, max: 100, default: 2, half: true, hint: 'Scales the grocery list.' }, { name: 'cookAt', label: 'Start cooking at', type: 'time', half: true, hint: 'Adds a reminder.' },
    { name: 'prep', label: 'Preparation checklist', type: 'checklist', addLabel: 'Add step', when: (v) => !!v.cookAt }, { name: 'notes', label: 'Notes', type: 'textarea', max: 2000 },
  ];
  const recipe = recipes.find((r) => r.id === slot.recipeId);
  return (
    <RecordDialog title={slot.id ? slot.title : `Add ${MEALS.find(([m]) => m === slot.meal)[1].toLowerCase()}`} path="/food/meals" record={slot.id ? slot : undefined} fields={fields} transform={(v) => ({ ...v, date: slot.date, meal: slot.meal })} onClose={onClose}>
      {recipe && (recipe.ingredients.length > 0 || recipe.steps.length > 0) && <details className="mb-4 rounded-xl bg-sage-50 px-4 py-2 text-sm"><summary className="min-h-9 py-1.5 font-medium">Recipe for {slot.servings}</summary><ul className="mb-2 list-disc pl-5">{recipe.ingredients.map((i, n) => <li key={n}>{i.name} {i.quantity !== null && amount(Math.round((i.quantity * slot.servings * 100) / recipe.servings) / 100, i.unit)}</li>)}</ul><ol className="mb-2 list-decimal space-y-1 pl-5">{recipe.steps.map((s, n) => <li key={n}>{s}</li>)}</ol></details>}
      {slot.id && <Button size="sm" variant="ghost" className="mb-3 text-rose" icon={Trash2} loading={remove.isPending} onClick={() => remove.mutate(slot.id, { onSuccess: onClose })}>Remove meal</Button>}
    </RecordDialog>
  );
}

export function Week() {
  const today = useToday();
  const [week, setWeek] = useState(startOfWeek(today));
  const [slot, setSlot] = useState(null);
  const range = { from: week, to: addDays(week, 6) };
  const query = useGet('/food/week', range);
  const recipes = useGet('/food/recipes');
  const state = useOpenRecord('/food/meals');
  const copy = useAction(() => api.post('/food/meals/repeat', { week }), { success: (r) => (r.length ? `Copied ${r.length} ${r.length === 1 ? 'meal' : 'meals'}` : 'These meals are already planned') });
  const opened = slot ?? state.record.data;
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2"><IconButton label="Previous week" icon={ChevronLeft} onClick={() => setWeek(addDays(week, -7))} /><span className="font-semibold">{relativeDay(week, today)} to {relativeDay(range.to, today)}</span><IconButton label="Next week" icon={ChevronRight} onClick={() => setWeek(addDays(week, 7))} /><Button variant="secondary" icon={Copy} className="sm:ml-auto" loading={copy.isPending} onClick={() => copy.mutate()}>Repeat last week</Button></div>
      <QueryState query={query} isEmpty={() => false}>{(rows) => (
        <div className="grid gap-3 lg:grid-cols-7">{weekDays(week).map((d) => (
          <section key={d} aria-label={relativeDay(d, today)} className={cn('min-w-0 rounded-2xl border border-line/70 bg-surface p-3', d === today && 'border-sage-500')}><h2 className="mb-2 text-sm font-semibold">{relativeDay(d, today)}</h2>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-1">{MEALS.map(([meal, name]) => (
              <div key={meal} className="min-w-0"><div className="flex items-center justify-between"><h3 className="text-xs text-muted">{name}</h3><IconButton label={`Add ${name.toLowerCase()} on ${relativeDay(d, today)}`} icon={Plus} onClick={() => setSlot({ date: d, meal })} /></div>
                {rows.filter((m) => m.date === d && m.meal === meal).map((m) => <button key={m.id} type="button" onClick={() => setSlot(m)} className="mb-1 block min-h-9 w-full rounded-lg bg-sage-50 px-2.5 py-1.5 text-left text-sm font-medium hover:bg-sage-100"><span className="break-words">{m.title}</span>{m.cookAt && <span className="block text-xs font-normal text-muted">Cook at {formatTime(m.cookAt)}</span>}</button>)}</div>
            ))}</div></section>
        ))}</div>
      )}</QueryState>
      {opened && recipes.data && <MealDialog key={opened.id ?? `${opened.date}${opened.meal}`} slot={opened} recipes={recipes.data} onClose={() => { setSlot(null); state.close(); }} />}
    </>
  );
}
