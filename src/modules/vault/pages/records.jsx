import { useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { LayoutGrid, Plus, Star, Table2 } from 'lucide-react';
import { Button, Card, Empty, IconButton } from '../../../shared/components/ui/index.jsx';
import { PinWarning } from '../components/record-dialogs.jsx';
import { RecordCards, RecordTable } from '../components/record-list.jsx';
import { findReused } from '../lib/strength.js';
import { categoryName, categoryOptions, matches, TYPES } from '../types.js';
import { useVault } from '../vault-context.jsx';

export function Records({ type, q, onOpen, onAdd }) {
  const vault = useVault(); const t = TYPES[type]; const { state } = useLocation();
  const [table, setTable] = useState(false);
  const [category, setCategory] = useState(state?.category ?? '');
  const [favorites, setFavorites] = useState(false);
  const all = useMemo(() => vault.records.filter((r) => r.type === type), [vault.records, type]);
  const reused = useMemo(() => (type === 'login' ? findReused(all) : null), [all, type]);
  const shown = all.filter((r) => (!q || matches(r, q)) && (!favorites || r.favorite) && (!category || categoryName(r, vault.categories) === category));
  const names = [...new Set([...categoryOptions(type, vault.categories).map(([, n]) => n), ...(all.some((r) => categoryName(r, vault.categories) === 'Uncategorised') ? ['Uncategorised'] : [])])];
  const List = table ? RecordTable : RecordCards;
  return (
    <section aria-label={t.label}>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <h2 className="mr-auto text-lg font-semibold">{t.label} <span className="font-normal text-muted tabular-nums">{all.length}</span></h2>
        {t.categories && <select aria-label="Filter by category" className="control w-auto max-w-48" value={category} onChange={(e) => setCategory(e.target.value)}><option value="">All categories</option>{names.map((n) => <option key={n}>{n}</option>)}</select>}
        <IconButton label="Only favourites" aria-pressed={favorites} icon={Star} iconClass={favorites ? 'fill-sun text-sun' : ''} onClick={() => setFavorites(!favorites)} />
        <IconButton label={table ? 'Show as cards' : 'Show as table'} icon={table ? LayoutGrid : Table2} onClick={() => setTable(!table)} />
        <Button icon={Plus} onClick={onAdd}>Add {t.noun}</Button>
      </div>
      {type === 'bank' && <PinWarning />}
      {!all.length ? <Card><Empty icon={t.icon} title={t.empty[0]} action={<Button variant="secondary" icon={Plus} onClick={onAdd}>Add {t.noun}</Button>}>{t.empty[1]}</Empty></Card>
        : !shown.length ? <Card><Empty title="Nothing matches">Try other words or clear the filters.</Empty></Card>
          : <List records={shown} onOpen={onOpen} reused={reused} />}
    </section>
  );
}
