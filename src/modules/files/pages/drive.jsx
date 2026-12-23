import { Fragment, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { ChevronRight, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button, Card, ErrorNote, QueryState, Tabs } from '../../../shared/components/ui/index.jsx';
import { api } from '../../../shared/lib/api.js';
import { useGet } from '../../../shared/lib/query.js';
import { FileBrowser } from '../components/browser.jsx';
import { ConnectButton, DriveConnection } from '../components/drive-connection.jsx';
import { useDrive } from '../data.js';

export const Crumbs = ({ label, steps }) => <nav aria-label={label} className="mb-4 flex flex-wrap items-center gap-1 text-sm">{steps.map(([name, to], i) => <Fragment key={to ?? name}>{i > 0 && <ChevronRight className="size-4 text-muted" aria-hidden />}{i < steps.length - 1 ? <Link to={to} className="inline-flex min-h-9 items-center font-medium text-sage-700 underline">{name}</Link> : <span aria-current="page" className="font-medium">{name}</span>}</Fragment>)}</nav>;

function Browse({ folderId, readOnly }) {
  const [view, setView] = useState('mine');
  const path = useGet(folderId ? `/drive/folders/${folderId}/path` : null, undefined, { staleTime: 60_000 });
  return (
    <>
      {folderId ? (path.data && <Crumbs label="Google Drive folders" steps={path.data.map((f, i) => [f.name, i ? `/files/drive/${f.id}` : '/files/drive'])} />) : <Tabs label="Part of Google Drive" className="mb-4 sm:w-fit" tabs={[['mine', 'My Drive'], ['shared', 'Shared with me']]} value={view} onChange={setView} />}
      {readOnly && <p className="mb-4 text-sm text-muted">These files stay in Google Drive. LifeOS may view and download them. <Link to="/files/settings" className="font-medium text-sage-700 underline">Allow changes</Link></p>}
      {!folderId && view === 'shared' ? <FileBrowser key="shared" fixed={{ source: 'google_drive', view: 'shared' }} emptyTitle="Nothing shared with you" />
        : <FileBrowser key={folderId ?? 'root'} fixed={{ source: 'google_drive', folderId: folderId ?? 'root' }} defaultSort="name-asc" emptyTitle="This folder is empty" searchHint={folderId ? 'Searching only this folder, not the ones inside it.' : 'Searching all of Google Drive.'} />}
    </>
  );
}
export function DrivePage() {
  const { folderId } = useParams();
  const drive = useDrive();
  return <QueryState query={drive}>{(d) => (d.state === 'connected' ? <Browse key={folderId} folderId={folderId} readOnly={d.access === 'read'} /> : <div className="max-w-xl"><DriveConnection /></div>)}</QueryState>;
}
/** Where Google sends the browser back. The code is useless without this session, and works once. */
export function ConnectPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate(); const client = useQueryClient();
  const [error, setError] = useState(null);
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const code = params.get('code'); const state = params.get('state'); const refused = params.get('error');
    window.history.replaceState(window.history.state, '', '/files/drive/connect'); // keeps the code out of the address and the history
    if (refused || !code || !state) { setError({ message: refused === 'access_denied' ? 'You chose not to allow access, so nothing was connected.' : 'Google did not complete the sign-in, so nothing was connected.' }); return; }
    api.post('/drive/connect/finish', { code, state }).then((d) => { client.setQueryData(['/drive', {}], d); client.invalidateQueries(); toast.success(`Connected to ${d.email}`); navigate('/files/drive', { replace: true }); }, setError);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="mx-auto max-w-md"><h1 className="mb-4 text-2xl font-semibold tracking-tight">Google Drive</h1>
      {error ? <div className="space-y-4"><ErrorNote error={error} /><div className="flex flex-wrap gap-2"><ConnectButton>Try again</ConnectButton><Button variant="secondary" onClick={() => navigate('/files', { replace: true })}>Back to My Files</Button></div></div>
        : <Card><p role="status" className="flex items-center gap-3"><Loader2 className="size-5 animate-spin text-sage-600" aria-hidden />Finishing the connection</p></Card>}
    </div>
  );
}
