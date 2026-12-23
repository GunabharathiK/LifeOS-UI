import { Link } from 'react-router-dom';
import { RankedBars } from '../../../shared/components/charts.jsx';
import { Button, Card, Empty, QueryState } from '../../../shared/components/ui/index.jsx';
import { api } from '../../../shared/lib/api.js';
import { useAction, useGet } from '../../../shared/lib/query.js';
import { DriveConnection } from '../components/drive-connection.jsx';
import { formatSize, itemLink, kindLabel, useDrive } from '../data.js';
import { DriveSpace, LifeOSSpace } from './overview.jsx';

function DriveCount() {
  const count = useAction(() => api.get('/drive/count'));
  return <Card title="Google Drive files">{count.data ? <p className="text-2xl font-semibold tabular-nums">{count.data.files.toLocaleString('en-IN')}{!count.data.complete && ' or more'}<span className="block text-sm font-normal text-muted">files that you own</span></p> : <div className="text-sm"><p className="mb-3 text-muted">Google doesn't give a total, so counting goes through the whole list. That can take a while.</p><Button variant="secondary" loading={count.isPending} onClick={() => count.mutate()}>Count files</Button></div>}</Card>;
}
const Files = ({ items }) => <ul className="text-sm">{items.map((f) => <li key={f.id}><Link to={itemLink(f)} className="flex min-h-10 items-center justify-between gap-3 border-b border-line/60"><span className="min-w-0 truncate font-medium">{f.name}</span><span className="shrink-0 text-muted tabular-nums">{formatSize(f.size)}</span></Link></li>)}</ul>;
export function StoragePage() {
  const query = useGet('/files/overview'); const drive = useDrive().data;
  return (
    <QueryState query={query}>{(d) => (
      <div className="space-y-6">
        <section aria-labelledby="lifeos-space"><h2 id="lifeos-space" className="mb-3 text-lg font-semibold">LifeOS storage</h2>
          <div className="grid items-start gap-4 lg:grid-cols-2"><LifeOSSpace data={d} />
            <Card title={`${d.files} ${d.files === 1 ? 'file' : 'files'} by type`}>{d.kinds.length ? <RankedBars format={formatSize} rows={d.kinds.map((k) => ({ name: kindLabel(k.kind), value: k.bytes, note: `${k.files}` }))} /> : <Empty compact title="No files yet" />}</Card>
            <Card title="Largest files">{d.largest.length ? <Files items={d.largest} /> : <Empty compact title="No files yet" />}</Card><Card title="Recently uploaded">{d.uploaded.length ? <Files items={d.uploaded} /> : <Empty compact title="No files yet" />}</Card>
            <Card title="Stored more than once" className="lg:col-span-2">{d.duplicates.length ? <ul className="space-y-3 text-sm">{d.duplicates.map((x) => <li key={x.files[0].id}><p className="text-muted">{x.files.length} copies, {formatSize(x.size)} each</p>{x.files.map((f) => <Link key={f.id} to={`/files/view/lifeos/${f.id}`} className="mr-4 inline-flex min-h-9 items-center text-sage-700 underline">{f.name}</Link>)}</li>)}</ul> : <Empty compact title="No duplicates">Every file in LifeOS is different.</Empty>}</Card></div></section>
        <section aria-labelledby="drive-space"><h2 id="drive-space" className="mb-3 text-lg font-semibold">Google Drive</h2><div className="grid items-start gap-4 lg:grid-cols-2">{drive?.state === 'connected' ? <><DriveSpace /><DriveCount /></> : <DriveConnection />}</div></section>
      </div>
    )}</QueryState>
  );
}
