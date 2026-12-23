import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Check, KeyRound, Loader2, RotateCw, Sparkles, Trash2, TriangleAlert, X } from 'lucide-react';
import { RecordForm } from '../../../shared/components/form/record-form.jsx';
import { Badge, Button, Card, Confirm, Empty, QueryState, SkeletonList } from '../../../shared/components/ui/index.jsx';
import { api } from '../../../shared/lib/api.js';
import { cn } from '../../../shared/lib/cn.js';
import { useAction, useGet, useRemove } from '../../../shared/lib/query.js';
import { useFinanceLists } from '../../finance/index.js';
import { fileUrl } from '../../files/index.js';
import { looksLikeLogin, sendLogins } from '../../vault/index.js';
import { STATUSES, isBusy, isUnsure, percent, reviewFields } from '../data.jsx';

const Confidence = ({ confidence }) => <span className={cn('text-xs tabular-nums', isUnsure(confidence) ? 'font-medium text-sun-ink' : 'text-muted')}>{isUnsure(confidence) ? `Please check, ${percent(confidence)} sure` : `${percent(confidence)} sure`}</span>;

function Original({ doc, extraction }) {
  const url = fileUrl(doc.id);
  return (
    <Card title="Original" action={<a href={url} target="_blank" rel="noreferrer" className="text-sm font-medium text-sage-700 underline">Open full size</a>}>
      {doc.mimeType === 'application/pdf' ? <iframe src={url} title={doc.originalName} className="h-[28rem] w-full rounded-lg border border-line" /> : <img src={url} alt={`Uploaded: ${doc.originalName}`} className="mx-auto max-h-[32rem] rounded-lg object-contain" />}
      {extraction && (
        <details className="mt-4 text-sm"><summary className="min-h-9 cursor-pointer font-medium">Text that was read{extraction.text && extraction.engine === 'ocr' ? ` (scan quality ${percent(extraction.scanConfidence)})` : ''}</summary>
          {extraction.text ? <pre className="mt-2 max-h-72 overflow-auto rounded-lg bg-paper p-3 font-sans text-sm whitespace-pre-wrap">{extraction.text}</pre> : <p className="text-muted">No readable text was found.</p>}
          {extraction.truncated && <p className="mt-2 text-muted">Only the first {extraction.pages} pages were read.</p>}
        </details>
      )}
    </Card>
  );
}
function ReviewForm({ doc, extraction, types, duplicates, onSaved }) {
  const [type, setType] = useState(extraction?.type ?? 'other');
  const [twin, setTwin] = useState(null);
  const lists = useFinanceLists();
  const applications = useGet('/career/applications');
  const changed = extraction && type !== extraction.type;
  const reread = useGet(changed && type !== 'other' ? `/documents/${doc.id}/as/${type}` : null, undefined, { staleTime: Infinity });
  const save = useAction((body) => api.post(`/documents/${doc.id}/save`, body), { silent: true, onSuccess: onSaved });
  const def = types.types.find((t) => t.key === type);
  const extracted = changed ? reread.data?.fields : extraction?.fields ?? {};
  const submit = async (values, allowDuplicate = false) => {
    try { await save.mutateAsync({ type, values, allowDuplicate }); setTwin(null); }
    catch (err) { if (err.code === 'POSSIBLE_DUPLICATE' && !allowDuplicate) setTwin({ message: err.message, values }); else { setTwin(null); throw err; } }
  };
  const ready = lists.ready && applications.data && (type === 'other' || extracted);
  const options = types.types.filter((t) => t.key !== 'other' && (!t.imageOnly || doc.mimeType !== 'application/pdf'));
  const needsAccount = def.fields.some((f) => f.type === 'account') && lists.ready && !lists.accounts.some((a) => a.status === 'active');
  return (
    <Card title="Check the details" className="min-w-0">
      {duplicates.map((d) => <p key={d.message} role="status" className="mb-3 flex gap-2 rounded-lg bg-sun-soft p-3 text-sm text-sun-ink"><TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden /><span>{d.message} <Link to={d.link} className="font-semibold underline">See it</Link></span></p>)}
      {extraction?.aiNote && <p role="status" className="mb-3 rounded-lg bg-sun-soft p-3 text-sm text-sun-ink">{extraction.aiNote}</p>}
      <label htmlFor="doc-type" className="mb-1.5 flex items-baseline justify-between gap-2 text-sm font-medium">What is this?{extraction && !changed && type !== 'other' && <Confidence confidence={extraction.typeConfidence} />}</label>
      <select id="doc-type" className="control" value={type} onChange={(e) => setType(e.target.value)}><option value="other">Choose a category…</option>{options.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}</select>
      {type !== 'other' && <p className="mt-1.5 mb-5 text-sm text-muted">Will be saved to: <span className="font-medium text-ink">{def.destination}</span></p>}
      {type === 'other' ? <p className="mt-4 text-sm text-muted">{extraction ? 'This could not be matched to a category. Choose one above and fill in the details, or just keep the file.' : 'Choose a category and fill in the details yourself, or just keep the file.'}</p>
        : needsAccount ? <p className="rounded-lg bg-sun-soft p-3 text-sm text-sun-ink">Money needs an account to go to. <Link to="/finance/accounts?new=1" className="font-semibold underline">Add your first account</Link>, then come back here.</p>
          : reread.isError ? <p role="alert" className="text-sm text-rose">{reread.error.message}</p>
            : !ready ? <SkeletonList rows={3} />
              : <RecordForm key={type} fields={reviewFields(def.fields, { ...lists, applications: applications.data }, extracted, Confidence)} record={Object.fromEntries(Object.entries(extracted).map(([k, v]) => [k, v.value]))} submitLabel="Confirm and save" onSubmit={(v) => submit(v)} />}
      {twin && <Confirm title="Already saved?" confirmLabel="Save anyway" variant="primary" loading={save.isPending} onClose={() => setTwin(null)} onConfirm={() => submit(twin.values, true).catch(() => {})}>{twin.message}</Confirm>}
      {save.isError && !twin && save.error.code === 'ALREADY_SAVED' && <p className="mt-3 text-sm"><Link to="/finance/transactions" className="font-semibold text-sage-700 underline">See your transactions</Link></p>}
    </Card>
  );
}
/** For a login that was uploaded before it could be recognised. */
function LoginFound({ doc, onIgnore }) {
  const navigate = useNavigate(); const client = useQueryClient();
  const move = useAction(async () => {
    const res = await fetch(fileUrl(doc.id), { credentials: 'include' });
    if (!res.ok) throw new Error('The picture could not be opened. Try again.');
    const onSaved = async () => {
      try { await api.delete(`/documents/${doc.id}`); toast.success(doc.inLibrary ? 'Removed from Smart Upload. The picture is still in My Files.' : 'The uploaded picture was deleted'); }
      catch { toast.error('The login is in the vault, but the uploaded picture could not be deleted. Delete it in Smart Upload.'); }
      client.invalidateQueries();
    };
    sendLogins([{ file: new File([await res.blob()], doc.originalName, { type: doc.mimeType }), onSaved }]);
    navigate('/vault/passwords');
  });
  return (
    <Card title="This looks like a login">
      <p className="text-sm">A username and password belong in the vault, where they are encrypted. Here, the picture and its text are stored without that protection.</p>
      <p className="mt-2 text-sm text-muted">The vault fills in the details for you to check. Once you save them, {doc.inLibrary ? 'this is removed from Smart Upload. The picture in My Files stays until you delete it there.' : 'the picture and text here are deleted.'}</p>
      <div className="mt-4 flex flex-wrap gap-2"><Button icon={KeyRound} loading={move.isPending} onClick={() => move.mutate()}>Move to the vault</Button><Button variant="ghost" onClick={onIgnore}>It isn&apos;t a login</Button></div>
    </Card>
  );
}
export function ReviewPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const types = useGet('/documents/types', undefined, { staleTime: Infinity });
  const query = useGet(`/documents/${id}`, undefined, { refetchInterval: (x) => (x.state.data && isBusy(x.state.data.document) ? 1200 : false) });
  const [removing, setRemoving] = useState(false); const [notLogin, setNotLogin] = useState(null);
  const act = useAction(({ path, body }) => api.post(`/documents/${id}/${path}`, body ?? {}));
  const remove = useRemove('/documents', 'Document deleted');
  const run = (path, body) => act.mutate({ path, body });
  return (
    <>
      <Link to="/upload" className="mb-3 inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-sage-700"><ArrowLeft className="size-4" aria-hidden />All uploads</Link>
      <QueryState query={query}>{({ document: doc, extraction, duplicates }) => {
        const open = ['review', 'failed'].includes(doc.status);
        const login = open && notLogin !== doc.id && doc.mimeType !== 'application/pdf' && looksLikeLogin(extraction?.text);
        return (
          <>
            <header className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex min-w-0 flex-wrap items-center gap-3"><h1 className="min-w-0 truncate text-2xl font-semibold tracking-tight">{doc.originalName}</h1><Badge tone={STATUSES[doc.status][1]}>{STATUSES[doc.status][0]}</Badge></div>
              {!isBusy(doc) && (
                <div className="flex flex-wrap gap-2">
                  {doc.status !== 'organized' && <Button size="sm" variant="secondary" icon={RotateCw} disabled={act.isPending} onClick={() => run('retry')}>Read again</Button>}
                  {doc.status !== 'organized' && types.data?.ai && <Button size="sm" variant="secondary" icon={Sparkles} disabled={act.isPending} onClick={() => run('retry', { ai: true })}>Read with AI</Button>}
                  {open && <Button size="sm" variant="secondary" disabled={act.isPending} onClick={() => run('save', { type: 'other' })}>Just keep the file</Button>}
                  {open && <Button size="sm" variant="ghost" icon={X} disabled={act.isPending} onClick={() => run('reject')}>Reject</Button>}
                  {!doc.savedTo?.recordId && <Button size="sm" variant="ghost" className="text-rose" icon={Trash2} onClick={() => setRemoving(true)}>Delete</Button>}
                </div>
              )}
            </header>
            {open && types.data?.ai && <p className="-mt-2 mb-4 text-sm text-muted">“Read with AI” sends this document to Anthropic. Everything else stays on your server.</p>}
            <div className="grid items-start gap-4 lg:grid-cols-2">
              <div className="order-2 lg:order-1"><Original doc={doc} extraction={extraction} /></div>
              <div className="order-1 min-w-0 lg:order-2">
                {doc.status === 'failed' && <p role="alert" className="mb-4 rounded-xl bg-rose-soft p-4 text-sm text-rose">{doc.error}</p>}
                {isBusy(doc) && <Card><div role="status" className="flex flex-col items-center py-12 text-center"><Loader2 className="size-8 animate-spin text-sage-600" aria-hidden /><p className="mt-3 font-medium">Reading your document</p><p className="mt-1 text-sm text-muted">You can leave this page. It will wait for you in Smart Upload.</p></div></Card>}
                {login && <LoginFound doc={doc} onIgnore={() => setNotLogin(doc.id)} />}
                {open && !login && types.data && <ReviewForm key={`${doc.id}:${extraction?.updatedAt}`} doc={doc} extraction={extraction} types={types.data} duplicates={duplicates} onSaved={() => {}} />}
                {doc.status === 'organized' && <Card><Empty icon={Check} title={doc.savedTo.recordId ? `Saved: ${doc.savedTo.label}` : 'The original is kept'} action={doc.savedTo.recordId && <Link to={doc.savedTo.link} className="inline-flex min-h-11 items-center rounded-lg bg-sage-600 px-4 text-sm font-semibold text-white">Open it</Link>}>{doc.savedTo.recordId ? 'The original file stays with it.' : 'Nothing was added to your modules.'}</Empty></Card>}
                {doc.status === 'rejected' && <Card><Empty icon={X} title="Rejected">Nothing was saved from this document. Choose “Read again” to reopen it.</Empty></Card>}
              </div>
            </div>
            {removing && <Confirm title={doc.inLibrary ? 'Take this out of Smart Upload?' : 'Delete this document?'} confirmLabel={doc.inLibrary ? 'Take out' : 'Delete'} loading={remove.isPending} onClose={() => setRemoving(false)} onConfirm={() => remove.mutate(id, { onSuccess: () => navigate('/upload') })}>{doc.inLibrary ? 'The text read from it will be deleted. The file itself stays in My Files.' : 'The file and the text read from it will be permanently deleted.'}</Confirm>}
          </>
        );
      }}</QueryState>
    </>
  );
}
