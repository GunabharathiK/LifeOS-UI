import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Folder, FolderPlus, Pencil, Plus, Star, StarOff, Trash2 } from 'lucide-react';
import { RecordDialog } from '../../../shared/components/form/record-form.jsx';
import { ActionMenu, Button, Card, Confirm, Empty, QueryState } from '../../../shared/components/ui/index.jsx';
import { api } from '../../../shared/lib/api.js';
import { useAction } from '../../../shared/lib/query.js';
import { FileBrowser } from '../components/browser.jsx';
import { DropArea } from '../components/uploader.jsx';
import { folderOptions, trail, useFolders } from '../data.js';
import { Crumbs } from './drive.jsx';

function FolderDialog({ folder, parentId, folders, onClose }) {
  // A folder can't go into itself or anything below it.
  const places = folderOptions(folders.filter((f) => !folder || !trail(folders, f.id).some((x) => x.id === folder.id)));
  return <RecordDialog title={folder ? 'Edit folder' : 'New folder'} path="/files/folders" record={folder} defaults={{ parentId }} onClose={onClose} fields={[{ name: 'name', label: 'Name', required: true, max: 80 }, { name: 'parentId', label: 'Inside', type: 'select', placeholder: 'Top level', options: places }]} />;
}
function useFolderActions(folders) {
  const [open, setOpen] = useState(null);
  const navigate = useNavigate(); const { id: here } = useParams();
  const star = useAction((f) => api.patch(`/files/folders/${f.id}`, { isStarred: !f.isStarred }));
  const remove = useAction((f) => api.delete(`/files/folders/${f.id}`), { success: (r) => (r.trashed ? `Folder deleted. ${r.trashed} ${r.trashed === 1 ? 'file is' : 'files are'} in the trash.` : 'Folder deleted'), onSuccess: () => { if (open.folder.id === here) navigate(open.folder.parentId ? `/files/folders/${open.folder.parentId}` : '/files/folders'); setOpen(null); } });
  const menu = (f) => <ActionMenu label={`Actions for ${f.name}`} items={[{ label: f.isStarred ? 'Remove star' : 'Star', icon: f.isStarred ? StarOff : Star, onSelect: () => star.mutate(f) }, { label: 'Rename or move', icon: Pencil, onSelect: () => setOpen({ type: 'edit', folder: f }) }, { label: 'Delete', icon: Trash2, danger: true, onSelect: () => setOpen({ type: 'delete', folder: f }) }]} />;
  const dialog = open?.type === 'delete' ? <Confirm title={`Delete “${open.folder.name}”?`} loading={remove.isPending} onClose={() => setOpen(null)} onConfirm={() => remove.mutate(open.folder)}>The folder and any folders inside it are deleted. Their files go to the LifeOS trash, where you can restore them.</Confirm>
    : open ? <FolderDialog folder={open.folder} parentId={open.parentId} folders={folders} onClose={() => setOpen(null)} /> : null;
  return { menu, dialog, create: (parentId = null) => setOpen({ type: 'new', parentId }) };
}
const Cards = ({ folders, all, menu }) => (
  <ul className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{folders.map((f) => { const inside = all.filter((x) => x.parentId === f.id).length; return (
    <li key={f.id} className="flex min-w-0 items-center gap-3 rounded-2xl border border-line/70 bg-surface py-2 pr-2 pl-4 shadow-card"><Folder className="size-6 shrink-0 fill-sage-100 text-sage-600" strokeWidth={1.5} aria-hidden /><Link to={`/files/folders/${f.id}`} className="min-w-0 flex-1 py-1.5"><span className="flex items-center gap-1.5"><span className="truncate font-medium hover:underline">{f.name}</span>{f.isStarred && <Star className="size-3.5 shrink-0 fill-sun text-sun" aria-label="Starred" />}</span><span className="block text-sm text-muted">{f.files} {f.files === 1 ? 'file' : 'files'}{inside > 0 && `, ${inside} ${inside === 1 ? 'folder' : 'folders'}`}</span></Link>{menu(f)}</li>
  ); })}</ul>
);
const starredFirst = (list) => [...list].sort((a, b) => b.isStarred - a.isStarred);
function Top({ folders }) {
  const { menu, dialog, create } = useFolderActions(folders);
  const suggest = useAction(() => api.post('/files/folders/suggested'), { success: 'Folders added' });
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2"><p className="text-sm text-muted">These folders hold LifeOS files. Google Drive keeps its own.</p><div className="flex flex-wrap gap-2">{folders.length > 0 && <Button variant="secondary" loading={suggest.isPending} onClick={() => suggest.mutate()}>Add suggested folders</Button>}<Button variant={folders.length ? 'primary' : 'secondary'} icon={Plus} onClick={() => create()}>New folder</Button></div></div>
      {folders.length ? <Cards folders={starredFirst(folders.filter((f) => !f.parentId))} all={folders} menu={menu} /> : <Card><Empty icon={FolderPlus} title="No folders yet" action={<Button loading={suggest.isPending} onClick={() => suggest.mutate()}>Add suggested folders</Button>}>Start with ten common ones, such as Identity Documents and Financial Documents, or make your own.</Empty></Card>}
      {dialog}
    </>
  );
}
function Inside({ folders, folder }) {
  const { menu, dialog, create } = useFolderActions(folders);
  const children = folders.filter((f) => f.parentId === folder.id);
  return (
    <>
      <div className="flex items-start justify-between gap-2"><Crumbs label="Folders" steps={[['Folders', '/files/folders'], ...trail(folders, folder.id).map((f) => [f.name, `/files/folders/${f.id}`])]} /><span className="flex shrink-0 items-center gap-1"><Button size="sm" variant="secondary" icon={Plus} onClick={() => create(folder.id)}>New folder</Button>{menu(folder)}</span></div>
      {children.length > 0 && <Cards folders={starredFirst(children)} all={folders} menu={menu} />}
      <DropArea folderId={folder.id} folderName={folder.name} />
      <FileBrowser key={folder.id} fixed={{ source: 'lifeos', folderId: folder.id }} emptyTitle="No files in this folder" searchHint="Searching this folder and the ones inside it." />
      {dialog}
    </>
  );
}
export const FoldersPage = () => <QueryState query={useFolders()}>{(folders) => <Top folders={folders} />}</QueryState>;
export function FolderPage() {
  const { id } = useParams();
  return <QueryState query={useFolders()}>{(folders) => { const folder = folders.find((f) => f.id === id); return folder ? <Inside folders={folders} folder={folder} /> : <Card><Empty icon={Folder} title="This folder no longer exists" action={<Link to="/files/folders" className="font-medium text-sage-700 underline">All folders</Link>} /></Card>; }}</QueryState>;
}
