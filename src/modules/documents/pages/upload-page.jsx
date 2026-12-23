import { useEffect, useRef, useState } from 'react';
import { Link, Route, Routes, useNavigate, useSearchParams } from 'react-router-dom';
import { Camera, FileText, FileUp, Loader2, ScanText } from 'lucide-react';
import { toast } from 'sonner';
import { Badge, Button, Card, Empty, PageHeader, QueryState } from '../../../shared/components/ui/index.jsx';
import { api } from '../../../shared/lib/api.js';
import { cn } from '../../../shared/lib/cn.js';
import { formatInstant } from '../../../shared/lib/dates.js';
import { useAction, useGet } from '../../../shared/lib/query.js';
import { useUser } from '../../auth/index.js';
import { ACCEPT, fileUrl } from '../../files/index.js';
import { isLoginPicture, sendLogins } from '../../vault/index.js';
import { ReviewPage } from './review-page.jsx';
import { STATUSES, isBusy } from '../data.jsx';

let declined = null; // a picture that came back from the vault because it isn't a login
function DropZone({ types }) {
  const [params] = useSearchParams();
  const hint = types?.types.find((t) => t.key === params.get('as'));
  const navigate = useNavigate();
  const input = useRef(null); const camera = useRef(null);
  const [over, setOver] = useState(false);
  const [problems, setProblems] = useState([]);
  const [checking, setChecking] = useState(false); const here = useRef(true);
  useEffect(() => { here.current = true; return () => { here.current = false; }; }, []);
  const upload = useAction(({ files }) => {
    const body = new FormData();
    if (hint) body.append('hint', hint.key);
    for (const f of files) body.append('files', f);
    return api.post('/documents', body);
  }, { silent: true, onSuccess: ({ uploaded, failed }, { toVault }) => {
    setProblems(failed.map((f) => f.message));
    failed.forEach((f) => toVault && toast.error(f.message));
    if (toVault) navigate('/vault/passwords');
    else if (uploaded.length === 1 && !failed.length) navigate(`/upload/${uploaded[0].id}`);
    else toast.success(`${uploaded.length} ${uploaded.length === 1 ? 'document' : 'documents'} uploaded`);
  }, onError: (err, { toVault }) => { setProblems([err.message]); if (toVault) { toast.error(err.message); navigate('/vault/passwords'); } } });
  useEffect(() => { if (declined) { const file = declined; declined = null; upload.mutate({ files: [file] }); } }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const send = async (list) => {
    const files = [...list];
    if (!files.length || checking) return;
    const max = (types?.maxMb ?? 15) * 1024 * 1024;
    const big = files.filter((f) => f.size > max).map((f) => `${f.name} is larger than ${types?.maxMb ?? 15} MB`);
    setProblems(files.length > 10 ? ['Choose up to 10 files at a time'] : big);
    if (big.length || files.length > 10) return;
    if (hint) { upload.mutate({ files }); return; }
    // Logins must not reach the server, so pictures are looked at here first.
    setChecking(true); const logins = []; const others = [];
    for (const f of files) ((await isLoginPicture(f)) ? logins : others).push(f);
    if (!here.current) { toast.error('Nothing was uploaded, because you left the page.'); return; }
    setChecking(false);
    sendLogins(logins.map((file) => ({ file, onDecline: () => { declined = file; } })));
    if (others.length) upload.mutate({ files: others, toVault: logins.length > 0 });
    else navigate('/vault/passwords');
  };
  const pick = (e) => { send(e.target.files); e.target.value = ''; };
  return (
    <div onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); send(e.dataTransfer.files); }}
      className={cn('mb-5 rounded-2xl border-2 border-dashed border-sage-300 bg-sage-50 px-4 py-8 text-center transition-colors sm:py-10', over && 'border-sage-600 bg-sage-100')}>
      <ScanText className="mx-auto size-9 text-sage-600" strokeWidth={1.5} aria-hidden />
      <p className="mt-3 font-semibold">{hint ? `Upload: ${hint.label.toLowerCase()}` : 'Drop in a screenshot, photo or PDF'}</p>
      <p className="mx-auto mt-1 max-w-md text-sm text-muted">It is read on your own server. You check every detail before anything is saved.</p>
      <div className="mt-4 flex flex-wrap justify-center gap-2">
        <input ref={input} type="file" multiple accept={ACCEPT} aria-label="Choose documents" className="sr-only" tabIndex={-1} onChange={pick} />
        <input ref={camera} type="file" accept="image/*" capture="environment" aria-label="Take a photo" className="sr-only" tabIndex={-1} onChange={pick} />
        <Button icon={FileUp} loading={checking || upload.isPending} onClick={() => input.current.click()}>{checking ? 'Checking the picture' : upload.isPending ? 'Uploading' : 'Choose files'}</Button>
        <Button variant="secondary" className="sm:hidden" icon={Camera} disabled={checking || upload.isPending} onClick={() => camera.current.click()}>Take photo</Button>
      </div>
      <p className="mt-3 text-xs text-muted">JPG, PNG, WEBP or PDF, up to {types?.maxMb ?? 15} MB each</p>
      <p className="mt-2 text-xs text-muted">Pictures are checked in this browser first. One that shows a username and password opens in the <Link to="/vault/passwords" className="font-medium text-sage-700 underline">vault</Link> and is not uploaded.</p>
      {problems.length > 0 && <ul role="alert" className="mx-auto mt-4 max-w-md space-y-1 rounded-lg bg-rose-soft p-3 text-left text-sm text-rose">{problems.map((p) => <li key={p}>{p}</li>)}</ul>}
    </div>
  );
}
function Row({ doc, types, timezone }) {
  const [label, tone] = STATUSES[doc.status];
  return (
    <li><Link to={`/upload/${doc.id}`} className="-mx-2 flex min-h-16 items-center gap-3 rounded-lg px-2 py-2 hover:bg-sand/60">
      {doc.mimeType === 'application/pdf' ? <span className="grid size-12 shrink-0 place-items-center rounded-lg bg-sand"><FileText className="size-5 text-muted" aria-hidden /></span> : <img src={fileUrl(doc.id)} alt="" loading="lazy" className="size-12 shrink-0 rounded-lg bg-sand object-cover" />}
      <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{doc.savedTo?.label ?? doc.originalName}</span>
        <span className="block truncate text-sm text-muted">{[types?.types.find((t) => t.key === (doc.savedTo?.type ?? doc.type))?.label, formatInstant(doc.createdAt, timezone)].filter(Boolean).join(', ')}</span></span>
      <Badge tone={tone}>{isBusy(doc) && <Loader2 className="size-3 animate-spin" aria-hidden />}{label}</Badge>
    </Link></li>
  );
}
function Inbox() {
  const { timezone } = useUser();
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');
  const types = useGet('/documents/types', undefined, { staleTime: Infinity });
  const docs = useGet('/documents', { ...(status && { status }), ...(q && { q }) }, { refetchInterval: (x) => (x.state.data?.some(isBusy) ? 1500 : false), placeholderData: (p) => p });
  return (
    <>
      <PageHeader title="Smart Upload" />
      <DropZone types={types.data} />
      <Card title="Upload history">
        <div className="mb-3 flex gap-2">
          <input type="search" aria-label="Search documents" placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} className="control min-w-0 flex-1 sm:max-w-xs" />
          <select aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value)} className="control w-36 shrink-0"><option value="">All</option>{Object.entries(STATUSES).map(([k, [label]]) => <option key={k} value={k}>{label}</option>)}</select>
        </div>
        <QueryState query={docs} empty={<Empty icon={ScanText} title={status || q ? 'No matching documents' : 'No documents yet'}>{status || q ? 'Try another search or status.' : 'Interview invitations, bills, recipes and appointments are good ones to start with.'}</Empty>}>
          {(rows) => <ul className="divide-y divide-line/60">{rows.map((d) => <Row key={d.id} doc={d} types={types.data} timezone={timezone} />)}</ul>}
        </QueryState>
      </Card>
    </>
  );
}
export const UploadPage = () => <Routes><Route index element={<Inbox />} /><Route path=":id" element={<ReviewPage />} /></Routes>;
