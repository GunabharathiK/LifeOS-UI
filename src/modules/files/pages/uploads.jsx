import { Badge, Card, QueryState } from '../../../shared/components/ui/index.jsx';
import { formatInstant } from '../../../shared/lib/dates.js';
import { useGet } from '../../../shared/lib/query.js';
import { useUser } from '../../auth/index.js';
import { FileBrowser } from '../components/browser.jsx';
import { DropArea } from '../components/uploader.jsx';
import { formatSize } from '../data.js';

const STATUS = { completed: ['Stored', 'sage'], failed: ['Failed', 'rose'], cancelled: ['Cancelled', 'neutral'], interrupted: ['Not finished', 'sun'], pending: ['In progress', 'neutral'], receiving: ['In progress', 'neutral'] };
export function UploadsPage() {
  const { timezone } = useUser();
  const history = useGet('/files/uploads');
  return (
    <>
      <DropArea />
      <FileBrowser fixed={{ source: 'lifeos' }} empty="Files you store in LifeOS appear here, including those attached in other modules." />
      <Card title="Upload history" className="mt-6"><QueryState query={history} empty={<p className="text-sm text-muted">Nothing uploaded to My Files yet.</p>}>{(rows) => (
        <ul className="max-h-96 divide-y divide-line/60 overflow-y-auto text-sm">{rows.map((r) => <li key={r.id} className="flex items-center gap-3 py-2.5"><span className="min-w-0 flex-1"><span className="block truncate font-medium">{r.name}</span><span className="block text-muted">{formatSize(r.size)}, {formatInstant(r.createdAt, timezone)}</span>{r.error && <span className="block text-rose">{r.error}</span>}</span><Badge tone={STATUS[r.status][1]}>{STATUS[r.status][0]}</Badge></li>)}</ul>
      )}</QueryState></Card>
    </>
  );
}
