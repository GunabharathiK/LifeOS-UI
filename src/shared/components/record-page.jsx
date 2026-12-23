import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { useRemove } from '../lib/query.js';
import { RecordDialog } from './form/record-form.jsx';
import { Button, Confirm, ErrorNote, Modal, SkeletonList } from './ui/index.jsx';

/** The create, edit and delete dialogs of a collection, driven by useOpenRecord. */
export function RecordDialogs({ state, path, noun, fields, defaults, transform, check, wide, warning, onSaved, children }) {
  const [removing, setRemoving] = useState(null);
  const remove = useRemove(path);
  const { id, isNew, record, close } = state;
  if (removing) {
    return (
      <Confirm title={`Delete this ${noun}?`} loading={remove.isPending} onClose={() => setRemoving(null)} onConfirm={() => remove.mutate(removing, { onSuccess: () => { setRemoving(null); close(); } })}>
        {warning ?? 'This cannot be undone.'}
      </Confirm>
    );
  }
  const shared = { path, fields, transform, check, wide, onSaved, onClose: close };
  if (isNew) return <RecordDialog key="new" title={`Add ${noun}`} defaults={defaults} {...shared} />;
  if (!id) return null;
  if (!record.data) return <Modal title={`Edit ${noun}`} onClose={close}>{record.isError ? <ErrorNote error={record.error} /> : <SkeletonList />}</Modal>;
  return (
    <RecordDialog key={id} title={`Edit ${noun}`} record={record.data} {...shared}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0 flex-1">{children?.(record.data)}</div>
        <Button size="sm" variant="ghost" className="text-rose" icon={Trash2} onClick={() => setRemoving(id)}>Delete</Button>
      </div>
    </RecordDialog>
  );
}
