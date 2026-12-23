import { useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { RecordForm } from '../../../shared/components/form/record-form.jsx';
import { Button, Confirm, IconButton, Modal } from '../../../shared/components/ui/index.jsx';
import { TYPE_LIST, TYPES } from '../types.js';
import { useVault } from '../vault-context.jsx';
import { plain } from './inputs.jsx';

const FIELDS = [plain({ name: 'name', label: 'Name', required: true, max: 50 }), { name: 'type', label: 'Used for', type: 'select', required: true, default: 'note', options: TYPE_LIST.filter((t) => t.categories).map((t) => [t.type, t.label]) }];
export function Categories() {
  const { categories, saveCategory, removeCategory } = useVault();
  const [edit, setEdit] = useState(null); const [removing, setRemoving] = useState(null); const [busy, setBusy] = useState(false);
  const remove = async () => { setBusy(true); try { await removeCategory(removing.id); toast.success('Category deleted'); } catch (e) { toast.error(e.message); } finally { setBusy(false); setRemoving(null); } };
  return (
    <>
      <p className="mb-3 text-sm text-muted">Add your own next to the built-in ones. Their names are encrypted too.</p>
      <ul className="mb-3 text-sm">{categories.map((c) => (
        <li key={c.id} className="flex min-h-11 items-center gap-1 border-b border-line/50"><span className="min-w-0 flex-1 truncate">{c.data.name} <span className="text-muted">({TYPES[c.data.type].label})</span></span>
          <IconButton label={`Rename ${c.data.name}`} icon={Pencil} onClick={() => setEdit(c)} /><IconButton label={`Delete ${c.data.name}`} icon={Trash2} onClick={() => setRemoving(c)} /></li>
      ))}</ul>
      <Button size="sm" variant="secondary" icon={Plus} onClick={() => setEdit({})}>Add category</Button>
      {edit && <Modal title={edit.id ? 'Edit category' : 'Add category'} onClose={() => setEdit(null)}><RecordForm fields={edit.id ? FIELDS.slice(0, 1) : FIELDS} record={edit.data} onCancel={() => setEdit(null)} onSubmit={async (v) => { await saveCategory(edit.id, { ...edit.data, ...v }); toast.success('Saved'); setEdit(null); }} /></Modal>}
      {removing && <Confirm title={`Delete ${removing.data.name}?`} loading={busy} onClose={() => setRemoving(null)} onConfirm={remove}>Records that use it are kept and shown as “Uncategorised”.</Confirm>}
    </>
  );
}
