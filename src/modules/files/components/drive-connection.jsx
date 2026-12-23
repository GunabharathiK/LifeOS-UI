import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Cloud } from 'lucide-react';
import { Badge, Button, Card, Confirm, QueryState, SkeletonList } from '../../../shared/components/ui/index.jsx';
import { api } from '../../../shared/lib/api.js';
import { useAction } from '../../../shared/lib/query.js';
import { useDrive } from '../data.js';

/** Goes to Google's own sign-in page. LifeOS never sees the password. */
export const useConnect = () => useAction((access) => api.post('/drive/connect', { access }), { onSuccess: ({ url }) => window.location.assign(url) });
export function ConnectButton({ children = 'Connect Google Drive', access = 'read', ...props }) {
  const connect = useConnect();
  return <Button icon={Cloud} loading={connect.isPending} onClick={() => connect.mutate(access)} {...props}>{children}</Button>;
}
const Setup = () => (
  <div className="space-y-2 text-sm"><p>Google Drive isn't set up on this server yet. It needs a free Google Cloud project, which only you can create.</p>
    <ol className="list-decimal space-y-1 pl-5 text-muted"><li>Follow the steps in <code className="text-ink">docs/MY-FILES.md in LifeOS-API</code>.</li><li>Put <code className="text-ink">GOOGLE_CLIENT_ID</code> and <code className="text-ink">GOOGLE_CLIENT_SECRET</code> in the API's <code className="text-ink">.env</code>.</li><li>Restart the server and come back here.</li></ol></div>
);
export function DriveConnection() {
  const query = useDrive();
  const [leaving, setLeaving] = useState(false); const [left, setLeft] = useState(null);
  const leave = useAction(() => api.delete('/drive'), { success: 'Google Drive disconnected', onSuccess: (r) => { setLeaving(false); setLeft(r); } });
  const connect = useConnect();
  return (
    <Card title="Google Drive" action={query.data && <Badge tone={{ connected: 'sage', expired: 'sun' }[query.data.state]}>{{ connected: 'Connected', expired: 'Needs reconnecting', none: 'Not connected' }[query.data.state]}</Badge>}>
      <QueryState query={query} loading={<SkeletonList rows={2} />}>{(d) => (!d.configured ? <Setup /> : d.state === 'none' ? (
        <div className="space-y-3 text-sm"><p>See your Drive files here, next to your LifeOS files. They stay in Google Drive, and nothing is copied unless you ask.</p><p className="text-muted">You sign in on Google's own page. LifeOS starts with permission to view and download only.</p><ConnectButton />
          {left && !left.revoked && <p role="status" className="rounded-lg bg-sun-soft p-3 text-sun-ink">Your saved access was deleted here, but Google didn't confirm ending it. Check <a className="font-semibold underline" href="https://myaccount.google.com/permissions" target="_blank" rel="noreferrer">your Google account's connections</a>.</p>}</div>
      ) : (
        <div className="space-y-4 text-sm">
          <p><span className="block font-medium break-words">{d.name || d.email}</span>{d.name && <span className="text-muted break-words">{d.email}</span>}</p>
          {d.state === 'expired' ? <><p className="text-sun-ink">The permission has expired or was removed at Google. Your files there are not affected.</p><ConnectButton access={d.access}>Reconnect</ConnectButton></> : (
            <div className="rounded-lg bg-paper p-3"><p className="font-medium">{d.access === 'write' ? 'LifeOS may view and change files' : 'LifeOS may only view and download'}</p>
              <p className="mt-1 text-muted">{d.access === 'write' ? 'You can rename, move, star, copy and delete Drive files from here. Deleting always asks first.' : 'To rename, move, star or delete Drive files from here, allow changes. Google will ask you to confirm.'}</p>
              <Button size="sm" variant="secondary" className="mt-3" loading={connect.isPending} onClick={() => connect.mutate(d.access === 'write' ? 'read' : 'write')}>{d.access === 'write' ? 'Go back to viewing only' : 'Allow changes'}</Button></div>
          )}
          <div className="flex flex-wrap gap-2"><Link to="/files/drive" className="inline-flex min-h-10 items-center font-medium text-sage-700 underline">Browse Google Drive</Link><Button variant="ghost" size="sm" className="ml-auto text-rose" onClick={() => setLeaving(true)}>Disconnect</Button></div>
        </div>
      ))}</QueryState>
      {leaving && <Confirm title="Disconnect Google Drive?" confirmLabel="Disconnect" loading={leave.isPending} onClose={() => setLeaving(false)} onConfirm={() => leave.mutate()}>Your files stay in Google Drive. LifeOS deletes its saved access. Drive files attached to Career, Finance and other records can't be opened from there until you connect again.</Confirm>}
    </Card>
  );
}
