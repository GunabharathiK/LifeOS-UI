import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Cloud, HardDrive } from 'lucide-react';
import { apiUrl } from '../../../shared/lib/api.js';
import { Badge } from '../../../shared/components/ui/index.jsx';
import { cn } from '../../../shared/lib/cn.js';
import { useUser } from '../../auth/index.js';
import { KINDS, SOURCES, formatDay, formatSize, itemLink, kindLabel } from '../data.js';
import { ItemMenu, StarButton } from './item-actions.jsx';
import { DetailsDialog } from './details.jsx';

export const SourceBadge = ({ source }) => { const Icon = source === 'lifeos' ? HardDrive : Cloud; return <Badge tone={source === 'lifeos' ? 'sage' : 'neutral'}><Icon className="size-3" aria-hidden />{SOURCES[source]}</Badge>; };
/** A small picture for images in LifeOS, and an icon for everything else. */
export function Thumb({ item, className, iconClass }) {
  const [broken, setBroken] = useState(false);
  const Icon = KINDS[item.kind]?.[1] ?? KINDS.other[1];
  const picture = item.source === 'lifeos' && item.kind === 'image' && !broken;
  return <span className={cn('grid shrink-0 place-items-center overflow-hidden bg-sage-50', className)}>{picture ? <img src={apiUrl(`/files/${item.id}/thumbnail`)} alt="" loading="lazy" className="size-full object-cover" onError={() => setBroken(true)} /> : <Icon className={cn('size-5 text-sage-600', iconClass)} strokeWidth={1.6} aria-hidden />}</span>;
}
const about = (item, timezone) => [item.isFolder ? 'Folder' : item.kind === 'other' ? item.extension.toUpperCase() || 'File' : kindLabel(item.kind), !item.isFolder && item.size !== null && formatSize(item.size), formatDay(item.trashedAt ?? item.modifiedAt, timezone) && `${item.trashedAt ? 'Deleted ' : ''}${formatDay(item.trashedAt ?? item.modifiedAt, timezone)}`, item.owner && `From ${item.owner}`].filter(Boolean).join(', ');

export function ItemList({ items, view = 'list' }) {
  const { timezone } = useUser();
  const [details, setDetails] = useState(null);
  const menu = (item) => <ItemMenu item={item} onDetails={item.isFolder ? undefined : () => setDetails(item)} />;
  return (
    <>
      {view === 'grid' ? (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">{items.map((item) => (
          <li key={`${item.source}:${item.id}`} className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-line/70 bg-surface shadow-card">
            <Link to={itemLink(item)} aria-label={item.name} className="block"><Thumb item={item} className="aspect-[4/3] w-full" iconClass="size-10" /></Link>
            <div className="flex min-w-0 flex-1 flex-col p-3"><Link to={itemLink(item)} title={item.name} className="truncate text-sm font-medium hover:underline">{item.name}</Link><p className="mt-0.5 truncate text-xs text-muted">{about(item, timezone)}</p>
              <div className="mt-auto flex items-center justify-between gap-1 pt-2"><SourceBadge source={item.source} /><span className="-mr-2 flex items-center">{menu(item)}</span></div></div>
          </li>
        ))}</ul>
      ) : (
        <ul className="divide-y divide-line/60 rounded-2xl border border-line/70 bg-surface shadow-card">{items.map((item) => (
          <li key={`${item.source}:${item.id}`} className="flex min-h-16 items-center gap-3 px-3 py-2 sm:px-4">
            <Thumb item={item} className="size-11 rounded-lg" />
            <Link to={itemLink(item)} className="min-w-0 flex-1 py-1"><span className="block truncate text-sm font-medium hover:underline">{item.name}</span><span className="block truncate text-xs text-muted sm:text-sm"><span className="sm:hidden">{SOURCES[item.source]}, </span>{about(item, timezone)}</span></Link>
            <span className="hidden sm:block"><SourceBadge source={item.source} /></span>
            <span className="flex items-center"><StarButton item={item} />{menu(item)}</span>
          </li>
        ))}</ul>
      )}
      {details && <DetailsDialog item={details} onClose={() => setDetails(null)} />}
    </>
  );
}
