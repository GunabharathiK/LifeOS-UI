import { useId, useRef, useState } from 'react';
import { FileText, FolderOpen, ImagePlus, Paperclip, X } from 'lucide-react';
import { api, apiUrl } from '../../../shared/lib/api.js';
import { cn } from '../../../shared/lib/cn.js';
import { useGet } from '../../../shared/lib/query.js';
import { Button, IconButton } from '../../../shared/components/ui/index.jsx';
import { FilePicker } from './picker.jsx';

export const ACCEPT = 'image/jpeg,image/png,image/webp,application/pdf';
/** Attachments may also be Office files, text and ZIP; the server checks them by content. */
const ATTACH = `${ACCEPT},.gif,.doc,.docx,.txt,.csv,.xls,.xlsx,.ppt,.pptx,.zip`;
export const fileUrl = (id) => apiUrl(`/files/${id}/content`);
export async function uploadFiles(files, path = '/files') {
  const body = new FormData();
  for (const f of files) body.append('files', f);
  return api.post(path, body);
}
function FileChip({ id, onRemove }) {
  const file = useGet(`/files/${id}`, undefined, { staleTime: 60_000 });
  const name = file.data?.name ?? file.data?.originalName;
  return (
    <li className="flex items-center gap-2 rounded-lg border border-line px-2 text-sm">
      <FileText className="size-4 shrink-0 text-muted" aria-hidden />
      <a href={fileUrl(id)} target="_blank" rel="noreferrer" className="min-w-0 flex-1 truncate py-2 hover:underline">{name ?? (file.isError ? 'File not available' : 'Loading…')}</a>
      {file.data?.provider === 'google_drive' && <span className="shrink-0 text-xs text-muted">Google Drive</span>}
      {onRemove && <IconButton label={`Remove ${name ?? 'file'}`} icon={X} onClick={onRemove} />}
    </li>
  );
}
export const FileList = ({ ids }) => (ids?.length ? <ul className="space-y-1.5">{ids.map((id) => <FileChip key={id} id={id} />)}</ul> : null);

function useUpload(onDone) {
  const [state, setState] = useState({ busy: false, error: null });
  const run = async (list) => {
    if (!list?.length) return;
    setState({ busy: true, error: null });
    try { onDone((await uploadFiles([...list])).map((f) => f.id)); setState({ busy: false, error: null }); }
    catch (err) { setState({ busy: false, error: err.message }); }
  };
  return [state, run];
}
/** Form control for a list of attached files. */
export function Attachments({ value, onChange }) {
  const input = useRef(null);
  const [picking, setPicking] = useState(false);
  const [{ busy, error }, run] = useUpload((ids) => onChange([...value, ...ids]));
  return (
    <div className="space-y-2">
      {value.length > 0 && <ul className="space-y-1.5">{value.map((id) => <FileChip key={id} id={id} onRemove={() => onChange(value.filter((x) => x !== id))} />)}</ul>}
      <input ref={input} type="file" multiple accept={ATTACH} className="sr-only" tabIndex={-1} aria-label="Attach files" onChange={(e) => { run(e.target.files); e.target.value = ''; }} />
      <div className="flex flex-wrap gap-2"><Button variant="secondary" size="sm" icon={Paperclip} loading={busy} onClick={() => input.current.click()}>Attach files</Button><Button variant="secondary" size="sm" icon={FolderOpen} onClick={() => setPicking(true)}>From My Files</Button></div>
      {picking && <FilePicker taken={value} onClose={() => setPicking(false)} onChoose={(id) => onChange([...new Set([...value, id])])} />}
      {error && <p role="alert" className="text-sm text-rose">{error}</p>}
    </div>
  );
}
/** Form control for a single photo. */
export function Photo({ value, onChange }) {
  const id = useId();
  const [picking, setPicking] = useState(false);
  const [{ busy, error }, run] = useUpload(([x]) => onChange(x));
  return (
    <div>
      <div className="flex items-center gap-3">
        <label htmlFor={id} className={cn('grid size-24 cursor-pointer place-items-center overflow-hidden rounded-xl border border-dashed border-sage-300 bg-sage-50 text-sage-700 focus-within:outline-2 focus-within:outline-sage-600', busy && 'animate-pulse')}>
          {value ? <img src={fileUrl(value)} alt="Current" className="size-full object-cover" /> : <ImagePlus className="size-6" aria-hidden />}
          <input id={id} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" aria-label="Choose photo" onChange={(e) => { run(e.target.files); e.target.value = ''; }} />
        </label>
        <div className="flex flex-wrap gap-1"><Button variant="ghost" size="sm" onClick={() => setPicking(true)}>From My Files</Button>{value && <Button variant="ghost" size="sm" onClick={() => onChange(null)}>Remove photo</Button>}</div>
      </div>
      {picking && <FilePicker picturesOnly onClose={() => setPicking(false)} onChoose={onChange} />}
      {error && <p role="alert" className="mt-1 text-sm text-rose">{error}</p>}
    </div>
  );
}
const direct = { toForm: (v) => v ?? [], fromForm: (v) => v };
export const attachmentsField = { name: 'attachments', label: 'Attachments', type: 'files', convert: direct, render: (p) => <Attachments {...p} /> };
export const photoField = (label = 'Photo') => ({ name: 'photoId', label, type: 'files', convert: { toForm: (v) => v ?? null, fromForm: (v) => v }, render: (p) => <Photo {...p} /> });
