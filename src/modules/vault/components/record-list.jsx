import { Copy, Star } from 'lucide-react';
import { toast } from 'sonner';
import { Badge, IconButton } from '../../../shared/components/ui/index.jsx';
import { cn } from '../../../shared/lib/cn.js';
import { formatInstant } from '../../../shared/lib/dates.js';
import { useUser } from '../../auth/index.js';
import { categoryName, TYPES, titleOf } from '../types.js';
import { useVault } from '../vault-context.jsx';
import { copy } from './inputs.jsx';

const subtitle = (r) => (r.data ? TYPES[r.type].subtitle(r.data) : 'Could not be decrypted');
function Actions({ record }) {
  const { setFavorite, markAccessed } = useVault(); const name = titleOf(record); const key = TYPES[record.type].copyable;
  return (
    <>
      {key && record.data?.[key] && <IconButton label={`Copy ${key === 'password' ? 'password' : 'secret'} of ${name}`} icon={Copy} onClick={() => { copy(record.data[key], key === 'password' ? 'Password' : 'Secret', { secret: true }); markAccessed(record.id); }} />}
      <IconButton label={`${name}: ${record.favorite ? 'remove from favourites' : 'add to favourites'}`} aria-pressed={record.favorite} icon={Star} iconClass={record.favorite ? 'fill-sun text-sun' : ''} onClick={() => setFavorite(record.id, !record.favorite).catch((e) => toast.error(e.message))} />
    </>
  );
}
export function RecordCards({ records, onOpen, reused }) {
  const { categories } = useVault();
  return (
    <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{records.map((r) => {
      const Icon = TYPES[r.type].icon; const category = categoryName(r, categories);
      return (
        <li key={r.id} className="flex items-center gap-1 rounded-2xl border border-line/70 bg-surface pr-2 shadow-card hover:border-sage-300">
          <button type="button" onClick={() => onOpen(r.id)} className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl p-4 text-left">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-sage-50"><Icon className="size-5 text-sage-600" aria-hidden /></span>
            <span className="min-w-0 flex-1"><span className="block truncate font-medium">{titleOf(r)}</span><span className="block truncate text-sm text-muted">{subtitle(r)}</span>
              {(category || reused?.has(r.id)) && <span className="mt-1 flex flex-wrap gap-1">{category && <Badge>{category}</Badge>}{reused?.has(r.id) && <Badge tone="sun">Reused</Badge>}</span>}</span>
          </button>
          <span className="flex shrink-0 flex-col sm:flex-row"><Actions record={r} /></span>
        </li>
      );
    })}</ul>
  );
}
export function RecordTable({ records, onOpen, reused }) {
  const { categories } = useVault(); const { timezone } = useUser();
  return (
    <div className="overflow-x-auto rounded-2xl border border-line/70 bg-surface shadow-card">
      <table className="w-full text-sm">
        <thead><tr className="border-b border-line text-left text-muted"><th className="px-4 py-3 font-medium">Name</th><th className="px-4 py-3 font-medium">Details</th><th className="hidden px-4 py-3 font-medium md:table-cell">Category</th><th className="hidden px-4 py-3 font-medium md:table-cell">Updated</th><th className="px-2"><span className="sr-only">Actions</span></th></tr></thead>
        <tbody>{records.map((r) => (
          <tr key={r.id} className="border-b border-line/50 last:border-0">
            <td className="max-w-48 px-4 py-1"><button type="button" onClick={() => onOpen(r.id)} className="block min-h-11 w-full truncate text-left font-medium hover:underline">{titleOf(r)}</button></td>
            <td className="max-w-48 truncate px-4 text-muted">{subtitle(r)}{reused?.has(r.id) && <Badge tone="sun" className="ml-2">Reused</Badge>}</td>
            <td className="hidden px-4 text-muted md:table-cell">{categoryName(r, categories)}</td>
            <td className="hidden px-4 whitespace-nowrap text-muted md:table-cell">{formatInstant(r.updatedAt, timezone)}</td>
            <td className="px-2 text-right whitespace-nowrap"><Actions record={r} /></td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  );
}
/** Short rows for the overview. Nothing secret is ever shown here, and PINs are not mentioned. */
export function RecordRows({ records, onOpen, when, none }) {
  const { timezone } = useUser();
  if (!records.length) return <p className="py-3 text-sm text-muted">{none}</p>;
  return (
    <ul>{records.map((r) => {
      const Icon = TYPES[r.type].icon;
      return (
        <li key={r.id}><button type="button" onClick={() => onOpen(r.id)} className={cn('flex min-h-12 w-full items-center gap-3 rounded-lg px-2 text-left text-sm hover:bg-sand')}>
          <Icon className="size-4 shrink-0 text-sage-600" aria-hidden /><span className="min-w-0 flex-1 truncate font-medium">{titleOf(r)}</span>
          <span className="shrink-0 text-xs text-muted">{when ? formatInstant(r[when], timezone) : TYPES[r.type].label}</span>
        </button></li>
      );
    })}</ul>
  );
}
