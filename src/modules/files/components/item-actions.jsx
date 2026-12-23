import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { ArchiveRestore, Copy, Download, ExternalLink, FolderInput, HardDriveDownload, Info, Pencil, ScanText, Star, StarOff, Trash2 } from 'lucide-react';
import { RecordForm } from '../../../shared/components/form/record-form.jsx';
import { ActionMenu, Button, Confirm, ErrorNote, IconButton, Modal, SkeletonList } from '../../../shared/components/ui/index.jsx';
import { api } from '../../../shared/lib/api.js';
import { useAction, useGet } from '../../../shared/lib/query.js';
import { download, folderOptions, itemPath, useFolders } from '../data.js';

function Rename({ item, onClose }) {
  const save = useAction((v) => api.patch(itemPath(item), v), { success: 'Renamed', silent: true });
  return <Modal title={`Rename ${item.isFolder ? 'folder' : 'file'}`} onClose={onClose}><RecordForm fields={[{ name: 'name', label: 'Name', required: true, max: 150 }]} record={item} submitLabel="Rename" onCancel={onClose} onSubmit={async (v) => { await save.mutateAsync(v); onClose(); }} /></Modal>;
}
/** Choosing one of the person's LifeOS folders. */
export function FolderChoice({ title, children, submitLabel, initial, onSubmit, onClose }) {
  const folders = useFolders();
  return (
    <Modal title={title} onClose={onClose}>
      {children && <p className="mb-4 text-sm text-muted">{children}</p>}
      {folders.isError ? <ErrorNote error={folders.error} /> : !folders.data ? <SkeletonList rows={2} />
        : <RecordForm fields={[{ name: 'folderId', label: 'Folder', type: 'select', placeholder: 'Top level (no folder)', options: folderOptions(folders.data) }]} record={{ folderId: initial }} submitLabel={submitLabel} onCancel={onClose} onSubmit={onSubmit} />}
    </Modal>
  );
}
function MoveInLifeOS({ item, onClose }) {
  const save = useAction((v) => api.patch(itemPath(item), v), { success: 'Moved', silent: true });
  return <FolderChoice title={`Move “${item.name}”`} submitLabel="Move here" initial={item.folderId} onClose={onClose} onSubmit={async (v) => { await save.mutateAsync(v); onClose(); }} />;
}
/** Walks through the folders of Google Drive itself. The file stays there. */
function MoveInDrive({ item, onClose }) {
  const [at, setAt] = useState('root');
  const path = useGet(`/drive/folders/${at}/path`);
  const inside = useGet('/files/items', { source: 'google_drive', folderId: at, foldersOnly: true, sort: 'name', dir: 'asc', limit: 100 });
  const save = useAction(() => api.patch(itemPath(item), { folderId: at }), { success: 'Moved in Google Drive', onSuccess: onClose });
  const rows = inside.data?.items.filter((f) => f.id !== item.id);
  return (
    <Modal title={`Move “${item.name}”`} description="It stays in Google Drive." onClose={onClose}>
      <p className="mb-2 flex flex-wrap items-center gap-1 text-sm">{(path.data ?? [{ id: 'root', name: 'My Drive' }]).map((f, i, all) => <span key={f.id}>{i > 0 && <span className="mx-1 text-muted">/</span>}{i < all.length - 1 ? <button type="button" className="min-h-9 font-medium text-sage-700 underline" onClick={() => setAt(f.id)}>{f.name}</button> : <span className="font-medium">{f.name}</span>}</span>)}</p>
      <div className="h-64 overflow-y-auto rounded-lg border border-line">
        {inside.isError ? <div className="p-3"><ErrorNote error={inside.error} onRetry={inside.refetch} /></div> : !rows ? <div className="p-3"><SkeletonList rows={3} /></div> : rows.length ? <ul>{rows.map((f) => <li key={f.id}><button type="button" onClick={() => setAt(f.id)} className="min-h-11 w-full truncate border-b border-line/60 px-3 text-left text-sm hover:bg-sand/60">{f.name}</button></li>)}</ul> : <p className="p-4 text-sm text-muted">No folders in here.</p>}
      </div>
      <div className="mt-4 flex justify-end gap-2"><Button variant="secondary" onClick={onClose}>Cancel</Button><Button disabled={!path.data || path.data.at(-1).id === item.folderId} loading={save.isPending} onClick={() => save.mutate()}>Move here</Button></div>
    </Modal>
  );
}
function Import({ item, onClose }) {
  const navigate = useNavigate();
  const [twin, setTwin] = useState(null);
  const save = useAction((v) => api.post('/files/import', { id: item.id, ...v }), { success: 'Copied into LifeOS', silent: true, onSuccess: (f) => { onClose(); navigate(`/files/view/lifeos/${f.id}`); } });
  const submit = async (v) => { try { await save.mutateAsync(v); } catch (err) { if (err.code !== 'DUPLICATE_FILE') throw err; setTwin({ message: err.message, values: v }); } };
  if (twin) return <Confirm title="Already in LifeOS" variant="primary" confirmLabel="Copy it anyway" loading={save.isPending} onClose={onClose} onConfirm={() => save.mutate({ ...twin.values, allowDuplicate: true })}>{twin.message}{save.isError && save.error.code !== 'DUPLICATE_FILE' && <p role="alert" className="mt-2 text-rose">{save.error.message}</p>}</Confirm>;
  return <FolderChoice title="Copy into LifeOS" submitLabel="Copy" onClose={onClose} onSubmit={submit}>The original stays in Google Drive. The copy is separate, so later changes to one don't reach the other.</FolderChoice>;
}

/** Everything that can be done with one file or Drive folder. Only what is really allowed is offered. */
export function useItemActions(item, { onGone, onDetails } = {}) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(null);
  const drive = item.source === 'google_drive'; const close = () => setOpen(null); const can = item.can;
  const run = useAction(async ({ verb, said, after }) => { await api.post(`${itemPath(item)}/${verb}`); toast.success(said); after?.(); });
  const act = (verb, said, after) => run.mutate({ verb, said, after });
  const star = useAction(() => api.patch(itemPath(item), { starred: !item.starred }));
  const scan = useAction(() => api.post('/documents/from-file', { fileId: item.id }), { onSuccess: (d) => navigate(`/upload/${d.id}`) });
  const remove = useAction(() => api.delete(itemPath(item)), { success: 'Permanently deleted', onSuccess: () => { close(); onGone?.(); } });
  const trash = () => act('trash', drive ? 'Moved to Google Drive trash' : 'Moved to trash', () => { close(); onGone?.(); });
  const items = [
    can.download && { label: 'Download', icon: Download, onSelect: () => download(item) },
    onDetails && { label: 'Details', icon: Info, onSelect: onDetails },
    can.star && { label: item.starred ? 'Remove star' : 'Star', icon: item.starred ? StarOff : Star, onSelect: () => star.mutate() },
    can.rename && { label: 'Rename', icon: Pencil, onSelect: () => setOpen('rename') },
    can.move && { label: 'Move', icon: FolderInput, onSelect: () => setOpen('move') },
    can.copy && { label: 'Make a copy', icon: Copy, onSelect: () => act('copy', 'Copy made') },
    can.import && !item.trashed && { label: 'Copy into LifeOS', icon: HardDriveDownload, onSelect: () => setOpen('import') },
    can.scan && { label: 'Read with Smart Upload', icon: ScanText, onSelect: () => scan.mutate() },
    item.webViewLink && { label: 'Open in Google Drive', icon: ExternalLink, onSelect: () => window.open(item.webViewLink, '_blank', 'noopener,noreferrer') },
    can.restore && { label: 'Restore', icon: ArchiveRestore, onSelect: () => act('restore', 'Restored') },
    can.trash && { label: drive ? 'Move to Google Drive trash' : 'Move to trash', icon: Trash2, danger: true, onSelect: () => (drive ? setOpen('trash') : trash()) },
    can.delete && { label: 'Delete permanently', icon: Trash2, danger: true, onSelect: () => setOpen('delete') },
  ].filter(Boolean);
  const dialog = open === 'rename' ? <Rename item={item} onClose={close} />
    : open === 'move' ? (drive ? <MoveInDrive item={item} onClose={close} /> : <MoveInLifeOS item={item} onClose={close} />)
      : open === 'import' ? <Import item={item} onClose={close} />
        : open === 'trash' ? <Confirm title={`Move “${item.name}” to Google Drive trash?`} confirmLabel="Move to trash" loading={run.isPending} onClose={close} onConfirm={trash}>This changes the original in your Google Drive. Google deletes files that stay in its trash for 30 days.</Confirm>
          : open === 'delete' ? <Confirm title={`Permanently delete “${item.name}”?`} loading={remove.isPending} onClose={close} onConfirm={() => remove.mutate()}>{drive ? 'The original will be removed from Google Drive for good. This can’t be undone.' : 'The file will be removed from LifeOS for good. This can’t be undone.'}</Confirm> : null;
  return { items, dialog, star, busy: run.isPending || scan.isPending };
}
export function ItemMenu({ item, ...options }) {
  const { items, dialog } = useItemActions(item, options);
  return <>{items.length > 0 && <ActionMenu label={`Actions for ${item.name}`} items={items} />}{dialog}</>;
}
export function StarButton({ item }) {
  const star = useAction(() => api.patch(itemPath(item), { starred: !item.starred }));
  if (!item.can.star) return item.starred ? <Star className="size-4 shrink-0 fill-sun text-sun" aria-label="Starred" /> : null;
  return <IconButton label={`${item.starred ? 'Remove star from' : 'Star'} ${item.name}`} icon={Star} iconClass={item.starred && 'fill-sun text-sun'} aria-pressed={item.starred} disabled={star.isPending} onClick={() => star.mutate()} />;
}
