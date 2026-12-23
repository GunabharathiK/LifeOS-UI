import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { Button, Confirm, Tabs } from '../../../shared/components/ui/index.jsx';
import { api } from '../../../shared/lib/api.js';
import { useAction, useGet } from '../../../shared/lib/query.js';
import { FileBrowser } from '../components/browser.jsx';
import { useDrive } from '../data.js';

export function TrashPage() {
  const drive = useDrive().data; const files = useGet('/files/overview').data?.trash.files ?? 0;
  const [place, setPlace] = useState('lifeos'); const [emptying, setEmptying] = useState(false);
  const empty = useAction(() => api.delete('/files/trash'), { success: (r) => `${r.deleted} deleted.${r.kept ? ` ${r.kept} kept, because other modules still use them.` : ''}`, onSuccess: () => setEmptying(false) });
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        {drive?.state === 'connected' ? <Tabs label="Which trash" tabs={[['lifeos', 'LifeOS trash'], ['google_drive', 'Google Drive trash']]} value={place} onChange={setPlace} /> : <h2 className="font-semibold">LifeOS trash</h2>}
        {place === 'lifeos' && files > 0 && <Button variant="secondary" className="text-rose" icon={Trash2} onClick={() => setEmptying(true)}>Empty trash</Button>}
      </div>
      <p className="mb-4 text-sm text-muted">{place === 'lifeos' ? 'Files stay here, and use space, until you restore or permanently delete them.' : 'This is the trash of your Google Drive. Google deletes files after 30 days there.'}</p>
      <FileBrowser key={place} fixed={{ source: place, view: 'trash' }} emptyTitle="The trash is empty" />
      {emptying && <Confirm title="Empty the LifeOS trash?" confirmLabel="Delete permanently" loading={empty.isPending} onClose={() => setEmptying(false)} onConfirm={() => empty.mutate()}>{files} {files === 1 ? 'file' : 'files'} will be deleted for good, except any still used by another module. This can't be undone. Google Drive is not affected.</Confirm>}
    </>
  );
}
