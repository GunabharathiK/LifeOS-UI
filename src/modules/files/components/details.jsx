import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { RecordForm } from '../../../shared/components/form/record-form.jsx';
import { Button, Modal, QueryState } from '../../../shared/components/ui/index.jsx';
import { api } from '../../../shared/lib/api.js';
import { moduleLabel } from '../../../shared/lib/module-registry.js';
import { useAction, useGet } from '../../../shared/lib/query.js';
import { useUser } from '../../auth/index.js';
import { CATEGORIES, SOURCES, categoryLabel, formatDay, formatSize, itemPath, kindLabel, trail, useFolders } from '../data.js';

const tagsText = { toForm: (v) => (v ?? []).join(', '), fromForm: (v) => v.split(',').map((t) => t.trim()).filter(Boolean) };
function Organise({ file }) {
  const save = useAction((v) => api.patch(itemPath(file), v), { success: 'Saved', silent: true });
  const known = useGet('/files/tags').data;
  const fields = useMemo(() => [
    { name: 'category', label: 'Category', type: 'select', placeholder: 'No category', options: CATEGORIES }, { name: 'tags', label: 'Tags', type: 'files', convert: tagsText, hint: known?.length ? `Separate with commas. Used before: ${known.slice(0, 8).join(', ')}` : 'Separate with commas.', render: ({ value, onChange, id }) => <input id={id} className="control" autoComplete="off" value={value} onChange={(e) => onChange(e.target.value)} /> },
    { name: 'description', label: 'Description', type: 'textarea', max: 2000 },
  ], [known]);
  return (
    <section aria-label="Organise" className="border-t border-line pt-4">
      {file.suggestedCategory && <p className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-sage-50 p-3 text-sm">This looks like {categoryLabel(file.suggestedCategory)}.<Button size="sm" variant="secondary" loading={save.isPending} onClick={() => save.mutate({ category: file.suggestedCategory })}>Use this category</Button></p>}
      <RecordForm key={file.modifiedAt} fields={fields} record={file} submitLabel="Save details" onSubmit={(v) => save.mutateAsync(v)} />
    </section>
  );
}
export function Details({ file }) {
  const { timezone } = useUser();
  const folders = useFolders();
  const lifeos = file.source === 'lifeos';
  const folder = lifeos && file.folderId ? trail(folders.data ?? [], file.folderId).map((f) => f.name).join(' / ') : null;
  const rows = [
    ['Stored in', SOURCES[file.source]], lifeos && ['Folder', folder || 'Top level'], ['Type', file.kind === 'other' ? file.mimeType : kindLabel(file.kind)], ['Size', formatSize(file.size)], [lifeos ? 'Uploaded' : 'Created', formatDay(file.createdAt, timezone)], ['Changed', formatDay(file.modifiedAt, timezone)],
    file.openedAt && ['Last opened', formatDay(file.openedAt, timezone)], file.trashedAt && ['Deleted', formatDay(file.trashedAt, timezone)], file.uploadedName && file.uploadedName !== file.name && ['Original name', file.uploadedName], file.owner && ['Owner', file.owner],
  ].filter(Boolean);
  return (
    <div className="space-y-5 text-sm">
      <dl className="space-y-2">{rows.map(([k, v]) => <div key={k} className="flex justify-between gap-4"><dt className="shrink-0 text-muted">{k}</dt><dd className="min-w-0 text-right font-medium break-words">{v}</dd></div>)}</dl>
      {file.checksum && <details><summary className="min-h-9 cursor-pointer text-muted">Checksum (SHA-256)</summary><code className="text-xs break-all">{file.checksum}</code></details>}
      <section><h3 className="font-semibold">Used in</h3>{file.uses.length ? <ul className="mt-1">{file.uses.map((u) => <li key={u.link}><Link to={u.link} className="flex min-h-9 items-center gap-2 text-sage-700 underline"><span className="min-w-0 truncate">{moduleLabel(u.module)}: {u.label}</span></Link></li>)}</ul> : <p className="mt-1 text-muted">Not attached to anything. You can choose it from the Career, Finance and other forms.</p>}</section>
      {file.duplicates?.length > 0 && <section><h3 className="font-semibold">Same content</h3><ul className="mt-1">{file.duplicates.map((d) => <li key={d.id}><Link to={`/files/view/lifeos/${d.id}`} className="inline-flex min-h-9 items-center text-sage-700 underline">{d.name}</Link></li>)}</ul></section>}
      {file.readLink && <Link to={file.readLink} className="inline-flex min-h-9 items-center font-medium text-sage-700 underline">See it in Smart Upload</Link>}
      {!lifeos && file.description && <section><h3 className="font-semibold">Description in Google Drive</h3><p className="mt-1 whitespace-pre-wrap text-muted">{file.description}</p></section>}
      {file.can.edit && <Organise file={file} />}
    </div>
  );
}
export function DetailsDialog({ item, onClose }) {
  const query = useGet(itemPath(item));
  return <Modal title={item.name} onClose={onClose}><QueryState query={query}>{(file) => <Details file={file} />}</QueryState></Modal>;
}
