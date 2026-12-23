import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FolderOpen, LayoutGrid, List, SlidersHorizontal } from 'lucide-react';
import { Button, Card, Empty, ErrorNote, IconButton, SkeletonList } from '../../../shared/components/ui/index.jsx';
import { useGet } from '../../../shared/lib/query.js';
import { CATEGORIES, FILE_KINDS, SORTS, folderOptions, useDrive, useFolders, useItems } from '../data.js';
import { ItemList } from './item-list.jsx';

const saved = () => { try { return localStorage.getItem('files-view') === 'grid' ? 'grid' : 'list'; } catch { return 'list'; } };
export const DriveProblem = ({ drive }) => (drive?.state === 'error' || drive?.state === 'expired' ? (
  <p role="status" className="mb-4 rounded-xl bg-sun-soft p-3 text-sm text-sun-ink">{drive.state === 'expired' ? <>Google Drive needs to be connected again. Only LifeOS files are shown. <Link to="/files/settings" className="font-semibold underline">Reconnect</Link></> : `${drive.message} Only LifeOS files are shown.`}</p>
) : null);
const Pick = ({ label, value, onChange, all, options }) => <label className="min-w-0 text-sm"><span className="mb-1 block text-muted">{label}</span><select className="control" value={value} onChange={(e) => onChange(e.target.value)}>{all && <option value="">{all}</option>}{options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>;

/** Search, filters, sorting and results. `fixed` is what this page always asks for, such as one place or one folder. */
export function FileBrowser({ fixed = {}, chooseSource, defaultSort = 'modified-desc', empty, emptyTitle = 'No files yet', searchHint, hideSort }) {
  const [view, setView] = useState(saved);
  const [text, setText] = useState(''); const [q, setQ] = useState('');
  const [filters, setFilters] = useState({}); const [open, setOpen] = useState(false); const [sort, setSort] = useState(defaultSort);
  useEffect(() => { const t = setTimeout(() => setQ(text.trim()), 300); return () => clearTimeout(t); }, [text]);
  const drive = useDrive().data; const folders = useFolders().data ?? []; const tags = useGet(open ? '/files/tags' : null).data ?? [];
  const set = (name) => (value) => setFilters((f) => ({ ...f, [name]: value || undefined }));
  const source = fixed.source ?? filters.source ?? (filters.folderId ? 'lifeos' : 'all'); const lifeos = source !== 'google_drive';
  const [by, dir] = sort.split('-');
  const chosen = Object.fromEntries(Object.entries({ ...filters, ...(!lifeos && { folderId: undefined, tag: undefined, category: undefined }), ...fixed }).filter(([, v]) => v));
  // At the top of Drive a search covers all of it; Google can't search inside a folder and those below it.
  if (q && chosen.source === 'google_drive' && chosen.folderId === 'root') delete chosen.folderId;
  if (chosen.folderId) chosen.source = source === 'all' ? 'lifeos' : source;
  const query = useItems({ source, sort: by, dir, ...chosen, ...(q && { q }) });
  const items = query.data?.pages.flatMap((p) => p.items) ?? [];
  const active = Object.values(filters).filter(Boolean).length;
  const change = (v) => { setView(v); try { localStorage.setItem('files-view', v); } catch { /* private mode */ } };
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <input type="search" aria-label="Search files" placeholder="Search by name" className="control min-w-0 flex-1 basis-40 sm:max-w-sm" value={text} onChange={(e) => setText(e.target.value)} />
        {!hideSort && <select aria-label="Sort by" className="control w-40" value={sort} onChange={(e) => setSort(e.target.value)}>{SORTS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>}
        <Button variant="secondary" icon={SlidersHorizontal} aria-expanded={open} onClick={() => setOpen(!open)}>Filters{active > 0 && ` (${active})`}</Button>
        <div className="ml-auto flex"><IconButton label="List view" icon={List} aria-pressed={view === 'list'} className={view === 'list' && 'bg-sand text-ink'} onClick={() => change('list')} /><IconButton label="Grid view" icon={LayoutGrid} aria-pressed={view === 'grid'} className={view === 'grid' && 'bg-sand text-ink'} onClick={() => change('grid')} /></div>
      </div>
      {open && (
        <div className="mb-4 grid grid-cols-2 gap-3 rounded-2xl border border-line/70 bg-surface p-4 sm:grid-cols-3 lg:grid-cols-4">
          {chooseSource && <Pick label="Stored in" value={filters.source ?? ''} onChange={(v) => setFilters((f) => ({ ...f, source: v || undefined, ...(v === 'google_drive' && { folderId: undefined, tag: undefined, category: undefined }) }))} all="Everywhere" options={[['lifeos', 'LifeOS'], ...(drive?.state === 'connected' ? [['google_drive', 'Google Drive']] : [])]} />}
          <Pick label="Type" value={filters.kind ?? ''} onChange={set('kind')} all="All types" options={FILE_KINDS} />
          {lifeos && !fixed.folderId && <Pick label="LifeOS folder" value={filters.folderId ?? ''} onChange={set('folderId')} all="Any folder" options={[['root', 'Not in a folder'], ...folderOptions(folders)]} />}
          {lifeos && <Pick label="Category" value={filters.category ?? ''} onChange={set('category')} all="Any category" options={CATEGORIES} />}
          {lifeos && <Pick label="Tag" value={filters.tag ?? ''} onChange={set('tag')} all="Any tag" options={tags.map((t) => [t, t])} />}
          {[['from', 'Added from'], ['to', 'Added until']].map(([k, label]) => <label key={k} className="min-w-0 text-sm"><span className="mb-1 block text-muted">{label}</span><input type="date" className="control" value={filters[k] ?? ''} onChange={(e) => set(k)(e.target.value)} /></label>)}
          {active > 0 && <Button variant="ghost" className="self-end" onClick={() => setFilters({})}>Clear filters</Button>}
          {source === 'all' && (filters.tag || filters.category || filters.folderId) && <p className="col-span-full text-sm text-muted">Folders, categories and tags belong to LifeOS files, so Google Drive is left out.</p>}
        </div>
      )}
      {q && searchHint && <p className="mb-3 text-sm text-muted">{searchHint}</p>}
      <DriveProblem drive={query.data?.pages[0].sources?.google_drive} />
      {query.isPending ? <SkeletonList rows={6} /> : query.isError && !items.length ? <ErrorNote error={query.error} onRetry={query.refetch} />
        : !items.length ? <Card><Empty icon={FolderOpen} title={q || active ? 'No matching files' : emptyTitle}>{q || active ? 'Try another word, or clear the filters. Google Drive matches the beginning of words.' : empty}</Empty></Card>
          : <><ItemList items={items} view={view} />
            {query.isError && <div className="mt-4"><ErrorNote error={query.error} onRetry={query.fetchNextPage} /></div>}
            {query.hasNextPage && !query.isError && <div className="mt-4 text-center"><Button variant="secondary" loading={query.isFetchingNextPage} onClick={() => query.fetchNextPage()}>Show more</Button></div>}</>}
    </>
  );
}
