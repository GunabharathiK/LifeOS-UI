import { Link } from 'react-router-dom';
import { Card, Empty, Progress, QueryState } from '../../../shared/components/ui/index.jsx';
import { RankedBars } from '../../../shared/components/charts.jsx';
import { formatInstant } from '../../../shared/lib/dates.js';
import { useGet } from '../../../shared/lib/query.js';
import { useUser } from '../../auth/index.js';
import { DriveConnection, ConnectButton } from '../components/drive-connection.jsx';
import { DropArea } from '../components/uploader.jsx';
import { Thumb } from '../components/item-list.jsx';
import { categoryLabel, formatDay, formatSize, itemLink, kindLabel, useDrive } from '../data.js';

const Figure = ({ label, value, to }) => <Link to={to} className="rounded-2xl border border-line/70 bg-surface p-4 shadow-card hover:border-sage-300"><span className="block text-sm text-muted">{label}</span><span className="mt-1 block text-2xl font-semibold tabular-nums">{value}</span></Link>;
export const More = ({ to, children = 'See all' }) => <Link to={to} className="text-sm font-medium text-sage-700 underline">{children}</Link>;
function Short({ title, items, to, empty }) {
  const { timezone } = useUser();
  return <Card title={title} action={items.length > 0 && <More to={to} />}>{items.length ? <ul>{items.map((f) => <li key={f.id}><Link to={itemLink(f)} className="-mx-2 flex min-h-12 items-center gap-3 rounded-lg px-2 hover:bg-sand/60"><Thumb item={f} className="size-9 rounded-md" /><span className="min-w-0 flex-1 truncate text-sm font-medium">{f.name}</span><span className="shrink-0 text-xs text-muted">{formatDay(f.createdAt, timezone)}</span></Link></li>)}</ul> : <Empty compact title={empty} />}</Card>;
}
/** The two places are always shown apart, because one's space says nothing about the other's. */
export function DriveSpace() {
  const drive = useDrive().data;
  const quota = useGet(drive?.state === 'connected' ? '/drive/quota' : null, undefined, { staleTime: 5 * 60_000 });
  if (drive?.state !== 'connected') return null;
  return (
    <Card title="Google Drive space" action={<More to="/files/drive">Browse</More>}><QueryState query={quota}>{(q) => (
      <div className="space-y-2 text-sm">{q.used === null ? <p className="text-muted">Google didn't give any storage figures for this account.</p> : <><p><span className="text-2xl font-semibold tabular-nums">{formatSize(q.used)}</span>{q.limit !== null && <span className="text-muted"> of {formatSize(q.limit)} used</span>}</p>{q.limit !== null ? <><Progress label="Google storage used" value={(q.used / q.limit) * 100} tone={q.used / q.limit > 0.9 ? 'rose' : 'sage'} /><p className="text-muted">{formatSize(q.available)} free. Google shares this space between Drive, Gmail and Photos.</p></> : <p className="text-muted">Google reports no limit for this account.</p>}{q.usedInDrive !== null && <p className="text-muted">Drive files use {formatSize(q.usedInDrive)}.</p>}</>}<p className="text-muted break-words">{drive.email}</p></div>
    )}</QueryState></Card>
  );
}
export const LifeOSSpace = ({ data: d }) => (
  <Card title="LifeOS space" action={<More to="/files/storage">Details</More>}><div className="space-y-2 text-sm"><p><span className="text-2xl font-semibold tabular-nums">{formatSize(d.used)}</span><span className="text-muted">{d.quota ? ` of ${formatSize(d.quota)} used` : ' used'}</span></p>{d.quota && <Progress label="LifeOS storage used" value={(d.used / d.quota) * 100} tone={d.used / d.quota > 0.9 ? 'rose' : 'sage'} />}<p className="text-muted">{d.quota ? 'The limit is set on your server.' : 'No limit is set on your server.'}{d.trash.files > 0 && ` The trash holds ${formatSize(d.trash.bytes)}.`}</p></div></Card>
);
export function Overview() {
  const { timezone } = useUser();
  const query = useGet('/files/overview'); const drive = useDrive().data; const activity = useGet('/activity', { module: 'files', limit: 8 });
  return (
    <QueryState query={query}>{(d) => (
      <div className="space-y-5">
        {drive?.configured && drive.state === 'none' && <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line/70 bg-surface p-4"><p className="min-w-0 flex-1 basis-60 text-sm"><span className="block font-semibold">See your Google Drive files here too</span><span className="text-muted">They stay in Google Drive.</span></p><ConnectButton /></div>}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4"><Figure label="Files in LifeOS" value={d.files} to="/files/uploads" /><Figure label="Folders" value={d.folders} to="/files/folders" /><Figure label="Starred in LifeOS" value={d.starred} to="/files/starred" /><Figure label="In LifeOS trash" value={d.trash.files} to="/files/trash" /></div>
        <DropArea />
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <LifeOSSpace data={d} />{drive?.state === 'connected' ? <DriveSpace /> : <DriveConnection />}
          <Short title="Recently opened" items={d.opened} to="/files/recent" empty="Files you open appear here" /><Short title="Recently uploaded" items={d.uploaded} to="/files/uploads" empty="No uploads yet" />
          <Short title="Starred" items={d.starredFiles} to="/files/starred" empty="No starred files" />
          <Card title="Types in LifeOS">{d.kinds.length ? <RankedBars format={(n) => `${n} ${n === 1 ? 'file' : 'files'}`} rows={[...d.kinds].sort((a, b) => b.files - a.files).map((k) => ({ name: kindLabel(k.kind), value: k.files }))} /> : <Empty compact title="No files yet" />}</Card>
          <Card title="Categories in LifeOS">{d.categories.some((c) => c.category) ? <RankedBars format={(n) => `${n} ${n === 1 ? 'file' : 'files'}`} rows={d.categories.map((c) => ({ name: categoryLabel(c.category) ?? 'No category', value: c.files }))} /> : <Empty compact title="No categories yet">Choose one in a file's details.</Empty>}</Card>
          <Card title="Recent activity"><QueryState query={activity} empty={<Empty compact title="Nothing yet" />}>{(rows) => <ul className="space-y-2.5 text-sm">{rows.map((a) => <li key={a.id}><span className="block break-words">{a.summary}</span><span className="text-xs text-muted">{formatInstant(a.createdAt, timezone)}</span></li>)}</ul>}</QueryState></Card>
        </div>
      </div>
    )}</QueryState>
  );
}
