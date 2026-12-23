import { useEffect, useState } from 'react';
import { Button, Empty, ErrorNote, Modal, SkeletonList, Tabs } from '../../../shared/components/ui/index.jsx';
import { api } from '../../../shared/lib/api.js';
import { useAction } from '../../../shared/lib/query.js';
import { formatSize, useDrive, useItems } from '../data.js';

/** Chooses a stored file for a form in any module. It gives back a reference; the file itself is not copied. */
export function FilePicker({ picturesOnly, taken = [], onChoose, onClose }) {
  const drive = useDrive().data;
  const [place, setPlace] = useState('lifeos'); const [text, setText] = useState(''); const [q, setQ] = useState('');
  useEffect(() => { const t = setTimeout(() => setQ(text.trim()), 300); return () => clearTimeout(t); }, [text]);
  const query = useItems({ source: place, sort: 'modified', dir: 'desc', limit: 30, ...(picturesOnly && { kind: 'image' }), ...(q && { q }) });
  const choose = useAction(async (item) => (item.source === 'lifeos' ? item.id : (await api.post('/files/references', { id: item.id })).id), { onSuccess: (id) => { onChoose(id); onClose(); } });
  const items = (query.data?.pages.flatMap((p) => p.items) ?? []).filter((i) => i.source === place && !taken.includes(i.id));
  return (
    <Modal title={picturesOnly ? 'Choose a picture' : 'Choose from My Files'} description="The same file is linked, not copied." onClose={onClose}>
      {!picturesOnly && drive?.state === 'connected' && <Tabs label="Where to look" className="mb-3" tabs={[['lifeos', 'LifeOS'], ['google_drive', 'Google Drive']]} value={place} onChange={setPlace} />}
      <input type="search" aria-label="Search files to attach" placeholder="Search by name" className="control mb-3" value={text} onChange={(e) => setText(e.target.value)} />
      <div className="h-72 overflow-y-auto rounded-lg border border-line">
        {query.isPending ? <div className="p-3"><SkeletonList rows={4} /></div> : query.isError ? <div className="p-3"><ErrorNote error={query.error} onRetry={query.refetch} /></div> : items.length ? (
          <ul>{items.map((i) => <li key={i.id}><button type="button" disabled={choose.isPending} onClick={() => choose.mutate(i)} className="flex min-h-12 w-full items-center justify-between gap-3 border-b border-line/60 px-3 text-left text-sm hover:bg-sand/60"><span className="min-w-0 truncate font-medium">{i.name}</span><span className="shrink-0 text-xs text-muted">{i.size !== null && formatSize(i.size)}</span></button></li>)}</ul>
        ) : <Empty compact title={q ? 'No matching files' : 'No files here yet'} />}
        {query.hasNextPage && <div className="p-2 text-center"><Button size="sm" variant="ghost" loading={query.isFetchingNextPage} onClick={() => query.fetchNextPage()}>Show more</Button></div>}
      </div>
    </Modal>
  );
}
