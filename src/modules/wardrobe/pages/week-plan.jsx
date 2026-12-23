import { useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Copy, GripVertical, Layers, X } from 'lucide-react';
import { Button, Card, Confirm, Empty, IconButton, QueryState } from '../../../shared/components/ui/index.jsx';
import { api } from '../../../shared/lib/api.js';
import { cn } from '../../../shared/lib/cn.js';
import { addDays, relativeDay, startOfWeek, weekDays } from '../../../shared/lib/dates.js';
import { useAction, useGet } from '../../../shared/lib/query.js';
import { useToday } from '../../auth/index.js';
import { Thumb } from '../components/outfit-summary.jsx';

export function WeekPlan() {
  const today = useToday();
  const [week, setWeek] = useState(startOfWeek(today));
  const range = { from: week, to: addDays(week, 6) };
  const plans = useGet('/wardrobe/plans', range);
  const outfits = useGet('/wardrobe/outfits');
  const items = useGet('/wardrobe/items');
  const [over, setOver] = useState(null);
  const [repeat, setRepeat] = useState(null);
  const plan = useAction(({ date, outfitId, allowRepeat }) => api.put(`/wardrobe/plans/${date}`, { outfitId, allowRepeat }), { success: 'Outfit planned', silent: true, onError: () => {} });
  const assign = (date, outfitId, allowRepeat) => plan.mutate({ date, outfitId, allowRepeat }, { onSuccess: () => setRepeat(null), onError: (err) => { if (err.code === 'OUTFIT_REPEAT') setRepeat({ date, outfitId, message: err.message }); else setRepeat({ message: err.message, error: true }); } });
  const clear = useAction((date) => api.delete(`/wardrobe/plans/${date}`));
  const worn = useAction(({ date, value }) => api.put(`/wardrobe/plans/${date}/worn`, { worn: value }), { success: (p) => (p.worn ? 'Marked as worn' : 'Marked as not worn') });
  const copy = useAction(() => api.post('/wardrobe/plans/repeat', { week }), { success: (r) => (r.length ? `Copied ${r.length} ${r.length === 1 ? 'day' : 'days'} from last week` : 'Every day already has an outfit') });
  const drop = (date) => (e) => { e.preventDefault(); setOver(null); const id = e.dataTransfer.getData('text/plain'); if (outfits.data?.some((o) => o.id === id)) assign(date, id); };
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2"><IconButton label="Previous week" icon={ChevronLeft} onClick={() => setWeek(addDays(week, -7))} /><span className="font-semibold">{relativeDay(week, today)} to {relativeDay(range.to, today)}</span><IconButton label="Next week" icon={ChevronRight} onClick={() => setWeek(addDays(week, 7))} /><Button variant="secondary" icon={Copy} className="sm:ml-auto" loading={copy.isPending} onClick={() => copy.mutate()}>Repeat last week</Button></div>
      <QueryState query={outfits} empty={<Card><Empty icon={Layers} title="Create an outfit first">Go to Outfits, combine a few clothes, then plan your week here.</Empty></Card>}>{(list) => (
        <>
          <Card title="Drag an outfit onto a day" className="mb-4 hidden lg:block"><ul className="flex flex-wrap gap-2">{list.map((o) => <li key={o.id} draggable onDragStart={(e) => { e.dataTransfer.setData('text/plain', o.id); e.dataTransfer.effectAllowed = 'copyMove'; }} className="flex min-h-10 cursor-grab items-center gap-1.5 rounded-lg border border-line bg-paper pr-3 pl-1.5 text-sm font-medium"><GripVertical className="size-4 text-muted" aria-hidden />{o.name}</li>)}</ul></Card>
          <QueryState query={plans}>{(rows) => <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-7">{weekDays(week).map((d) => {
            const p = rows.find((x) => x.date === d);
            const outfit = p && list.find((o) => o.id === p.outfitId);
            return (
              <section key={d} aria-label={relativeDay(d, today)} onDragOver={(e) => { e.preventDefault(); setOver(d); }} onDragLeave={() => setOver(null)} onDrop={drop(d)} className={cn('flex min-w-0 flex-col rounded-2xl border border-line/70 bg-surface p-3', d === today && 'border-sage-500', over === d && 'outline-2 outline-sage-500')}>
                <div className="mb-2 flex min-h-9 items-center justify-between"><h2 className="text-sm font-semibold">{relativeDay(d, today)}</h2>{p && <IconButton label={`Clear ${relativeDay(d, today)}`} icon={X} onClick={() => clear.mutate(d)} />}</div>
                {p && <div className="mb-3 flex-1"><p className="text-sm font-medium">{p.outfitName}</p><div className="mt-2 flex flex-wrap gap-1.5">{outfit?.itemIds.map((id) => items.data?.find((i) => i.id === id)).filter(Boolean).map((i) => <Thumb key={i.id} item={i} className="size-10" />)}</div>
                  {d <= today && <Button size="sm" variant={p.worn ? 'primary' : 'secondary'} icon={p.worn ? Check : undefined} className="mt-2" onClick={() => worn.mutate({ date: d, value: !p.worn })}>{p.worn ? 'Worn' : 'I wore this'}</Button>}</div>}
                <select aria-label={`Outfit for ${relativeDay(d, today)}`} className="control mt-auto" value={p?.outfitId ?? ''} onChange={(e) => e.target.value && assign(d, e.target.value)}><option value="">{p ? 'Outfit deleted' : 'Choose outfit'}</option>{list.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select>
              </section>
            );
          })}</div>}</QueryState>
        </>
      )}</QueryState>
      {repeat && <Confirm title={repeat.error ? "That didn't work" : 'Wear it again so soon?'} variant="primary" confirmLabel={repeat.error ? 'OK' : 'Use it anyway'} loading={plan.isPending} onClose={() => setRepeat(null)} onConfirm={() => (repeat.error ? setRepeat(null) : assign(repeat.date, repeat.outfitId, true))}>{repeat.message}</Confirm>}
    </>
  );
}
