import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Download, ExternalLink } from 'lucide-react';
import { ActionMenu, Badge, Button, Card, ErrorNote, QueryState, SkeletonList, Tabs } from '../../../shared/components/ui/index.jsx';
import { useGet } from '../../../shared/lib/query.js';
import { Details } from '../components/details.jsx';
import { useItemActions } from '../components/item-actions.jsx';
import { SourceBadge, Thumb } from '../components/item-list.jsx';
import { contentUrl, download, formatSize, itemPath, kindLabel } from '../data.js';

function Sheets({ sheets }) {
  const [at, setAt] = useState(0);
  return (
    <>{sheets.length > 1 && <Tabs label="Sheets" className="mb-3" tabs={sheets.map((s, i) => [i, s.name])} value={at} onChange={setAt} />}
      <div className="max-h-[70vh] overflow-auto rounded-lg border border-line" tabIndex={0} role="region" aria-label="Table"><table className="text-sm"><tbody>{sheets[at].rows.map((r, i) => <tr key={i} className="border-b border-line/60">{r.map((c, j) => <td key={j} className="max-w-80 min-w-20 border-r border-line/40 px-2.5 py-1.5 align-top break-words">{c}</td>)}</tr>)}</tbody></table>{!sheets[at].rows.length && <p className="p-4 text-sm text-muted">This sheet is empty.</p>}</div></>
  );
}
const NoPreview = ({ file, reason }) => (
  <div className="flex flex-col items-center py-10 text-center"><Thumb item={file} className="size-20 rounded-2xl" iconClass="size-9" /><p className="mt-4 max-w-full font-semibold break-words">{file.name}</p><p className="mt-1 text-sm text-muted">{file.kind === 'other' ? file.mimeType : kindLabel(file.kind)}, {formatSize(file.size)}</p><p className="mt-3 max-w-sm text-sm text-muted">{reason}</p>
    <div className="mt-5 flex flex-wrap justify-center gap-2">{file.can.download && <Button icon={Download} onClick={() => download(file)}>Download</Button>}{file.webViewLink && <a href={file.webViewLink} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-line bg-surface px-4 text-sm font-semibold hover:bg-sand/60 sm:min-h-10"><ExternalLink className="size-4" aria-hidden />Open in Google Drive</a>}</div></div>
);
function Preview({ file }) {
  const query = useGet(`${itemPath(file)}/preview`, undefined, { staleTime: 5 * 60_000, refetchOnMount: false });
  const [broken, setBroken] = useState(false);
  if (query.isPending) return <SkeletonList rows={6} />;
  if (query.isError) return <ErrorNote error={query.error} onRetry={query.refetch} />;
  const p = query.data; const url = contentUrl(file);
  if (p.type === 'none' || broken) return <NoPreview file={file} reason={p.reason ?? 'The picture could not be shown.'} />;
  return (
    <>
      {p.type === 'image' && <img src={url} alt={file.name} onError={() => setBroken(true)} className="mx-auto max-h-[75vh] rounded-lg object-contain" />}
      {p.type === 'pdf' && <iframe src={url} title={file.name} className="h-[75vh] w-full rounded-lg border border-line" />}
      {p.type === 'text' && <pre className="max-h-[75vh] overflow-auto rounded-lg bg-paper p-4 text-sm whitespace-pre-wrap" tabIndex={0}>{p.text}</pre>}
      {p.type === 'table' && <Sheets sheets={p.sheets} />}
      {p.type === 'blocks' && <div className="max-h-[75vh] space-y-6 overflow-auto rounded-lg bg-paper p-4 sm:p-6" tabIndex={0} role="region" aria-label="Text of the document">{p.sections.map((s, i) => <section key={i}>{s.title && <h2 className="mb-2 text-sm font-semibold text-muted">{s.title}</h2>}{s.blocks.length ? s.blocks.map((b, j) => <p key={j} className="mb-2 leading-relaxed whitespace-pre-wrap">{b}</p>) : <p className="text-sm text-muted">No text here.</p>}</section>)}</div>}
      <p className="mt-3 flex flex-wrap justify-between gap-2 text-sm text-muted"><span>{[p.textOnly && 'Text only, without the layout and pictures. Download it to see everything.', p.truncated && 'Only the first part is shown.'].filter(Boolean).join(' ')}</span>{['image', 'pdf'].includes(p.type) && <a href={url} target="_blank" rel="noreferrer" className="font-medium text-sage-700 underline">Open full size</a>}</p>
    </>
  );
}
function File({ file, back }) {
  const { items, dialog } = useItemActions(file, { onGone: back });
  return (
    <>
      <header className="mb-5 flex flex-wrap items-center justify-between gap-3"><div className="min-w-0 max-w-full"><h1 className="text-xl font-semibold tracking-tight break-words sm:text-2xl">{file.name}</h1><p className="mt-1.5 flex gap-2"><SourceBadge source={file.source} />{file.trashed && <Badge tone="rose">In the trash</Badge>}</p></div>
        <div className="flex items-center gap-2">{file.can.download && <Button icon={Download} onClick={() => download(file)}>Download</Button>}{items.length > 0 && <ActionMenu label="More actions" items={items.filter((i) => i.label !== 'Download')} />}</div></header>
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]"><Card><Preview file={file} /></Card><Card title="Details"><Details file={file} /></Card></div>
      {dialog}
    </>
  );
}
export function PreviewPage() {
  const params = useParams(); const navigate = useNavigate();
  const query = useGet(itemPath(params));
  const home = params.source === 'google_drive' ? '/files/drive' : '/files/uploads';
  const back = () => (window.history.state?.idx > 0 ? navigate(-1) : navigate(home));
  return <><button type="button" onClick={back} className="mb-3 inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-sage-700"><ArrowLeft className="size-4" aria-hidden />Back</button>
    {query.isError && !query.data ? <><h1 className="mb-4 text-2xl font-semibold">File</h1><ErrorNote error={query.error} onRetry={query.refetch} /><Link to="/files" className="mt-4 inline-block font-medium text-sage-700 underline">My Files</Link></> : <QueryState query={query}>{(file) => <File key={file.id} file={file} back={back} />}</QueryState>}</>;
}
