import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Camera, Check, CloudUpload, Loader2, TriangleAlert, Upload, X } from 'lucide-react';
import { Button, Card, IconButton, Progress } from '../../../shared/components/ui/index.jsx';
import { cn } from '../../../shared/lib/cn.js';
import { formatSize, useFileSettings } from '../data.js';
import { addUploads, cancelUpload, clearUploads, isActive, onUploaded, retryUpload, useUploads } from '../upload-queue.js';

/** The file chooser behind every Upload button. */
export function UploadButton({ folderId, children = 'Upload', ...props }) {
  const input = useRef(null);
  const settings = useFileSettings().data;
  return (
    <>
      <input ref={input} type="file" multiple accept={settings?.types.map((t) => `.${t}`).join(',')} aria-label="Choose files to store" className="sr-only" tabIndex={-1} onChange={(e) => { addUploads(e.target.files, { folderId, settings }); e.target.value = ''; }} />
      <Button icon={Upload} onClick={() => input.current.click()} {...props}>{children}</Button>
    </>
  );
}
export function DropArea({ folderId, folderName }) {
  const settings = useFileSettings().data;
  const camera = useRef(null);
  const [over, setOver] = useState(false);
  return (
    <div onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); addUploads(e.dataTransfer.files, { folderId, settings }); }}
      className={cn('mb-5 rounded-2xl border-2 border-dashed border-sage-300 bg-sage-50 px-4 py-6 text-center transition-colors', over && 'border-sage-600 bg-sage-100')}>
      <CloudUpload className="mx-auto size-8 text-sage-600" strokeWidth={1.5} aria-hidden />
      <p className="mt-2 font-semibold">{folderName ? `Drop files into ${folderName}` : 'Drop files here to store them in LifeOS'}</p>
      <div className="mt-3 flex flex-wrap justify-center gap-2">
        <UploadButton folderId={folderId}>Choose files</UploadButton>
        <input ref={camera} type="file" accept="image/*" capture="environment" aria-label="Take a photo to store" className="sr-only" tabIndex={-1} onChange={(e) => { addUploads(e.target.files, { folderId, settings }); e.target.value = ''; }} />
        <Button variant="secondary" className="sm:hidden" icon={Camera} onClick={() => camera.current.click()}>Take photo</Button>
      </div>
      {settings && <p className="mx-auto mt-3 max-w-lg text-xs text-muted">{settings.types.join(', ').toUpperCase()}, up to {settings.maxMb} MB each</p>}
    </div>
  );
}
const TEXT = { waiting: 'Waiting', checking: 'Checking and storing', done: 'Stored', cancelled: 'Cancelled' };
function Row({ job: j }) {
  const bad = ['failed', 'refused'].includes(j.status);
  return (
    <li className="py-2.5 text-sm">
      <div className="flex items-center gap-2">
        {j.status === 'done' ? <Check className="size-4 shrink-0 text-sage-600" aria-hidden /> : isActive(j) ? <Loader2 className="size-4 shrink-0 animate-spin text-sage-600" aria-hidden /> : <TriangleAlert className={cn('size-4 shrink-0', bad ? 'text-rose' : 'text-sun-ink')} aria-hidden />}
        <span className="min-w-0 flex-1 truncate font-medium">{j.name}</span>
        <span className="shrink-0 text-muted tabular-nums">{j.status === 'sending' ? `${j.progress}%` : TEXT[j.status] ?? formatSize(j.size)}</span>
        {isActive(j) && <IconButton label={`Cancel ${j.name}`} icon={X} onClick={() => cancelUpload(j.key)} />}
      </div>
      {j.status === 'sending' && <div className="mt-1.5"><Progress value={j.progress} label={`Uploading ${j.name}`} /></div>}
      {j.error && <p role="alert" className={cn('mt-1', bad ? 'text-rose' : 'text-sun-ink')}>{j.error}</p>}
      {j.status === 'duplicate' && <div className="mt-2 flex gap-2"><Button size="sm" variant="secondary" onClick={() => retryUpload(j.key, true)}>Store it anyway</Button><Button size="sm" variant="ghost" onClick={() => cancelUpload(j.key)}>Skip</Button></div>}
      {j.status === 'failed' && <Button size="sm" variant="secondary" className="mt-2" onClick={() => retryUpload(j.key)}>Try again</Button>}
    </li>
  );
}
export function UploadList() {
  const jobs = useUploads();
  const client = useQueryClient();
  useEffect(() => onUploaded(() => client.invalidateQueries()), [client]);
  const active = jobs.filter(isActive).length;
  useEffect(() => {
    if (!active) return undefined;
    const warn = (e) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [active]);
  if (!jobs.length) return null;
  return (
    <Card className="mb-5" title={active ? `Uploading ${active} ${active === 1 ? 'file' : 'files'}` : 'Uploads'} action={!active && <Button size="sm" variant="ghost" onClick={clearUploads}>Clear</Button>}>
      <ul className="max-h-80 divide-y divide-line/60 overflow-y-auto">{jobs.map((j) => <Row key={j.key} job={j} />)}</ul>
    </Card>
  );
}
