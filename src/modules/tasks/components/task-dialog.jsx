import { useState } from 'react';
import { RecordForm } from '../../../shared/components/form/record-form.jsx';
import { checkTimes } from '../../../shared/components/form/fields.js';
import { Button, Modal } from '../../../shared/components/ui/index.jsx';
import { useAction, useGet } from '../../../shared/lib/query.js';
import { useToday } from '../../auth/index.js';
import { deleteTask, saveTask } from '../data.js';

const fieldsFor = (categories, kind) => [
  { name: 'title', label: 'Title', required: true },
  { name: 'date', label: 'Date', type: 'date', required: true },
  { name: 'startTime', label: 'Start', type: 'time', half: true },
  { name: 'endTime', label: 'End', type: 'time', half: true },
  ...(kind === 'event' ? [] : [
    { name: 'category', label: 'Category', type: 'select', options: categories, required: true, half: true, default: 'Personal' },
    { name: 'priority', label: 'Priority', type: 'select', required: true, half: true, default: 'medium', options: [['low', 'Low'], ['medium', 'Medium'], ['high', 'High']] },
  ]),
  { name: 'recurrence', label: 'Repeat', type: 'recurrence' },
  { name: 'reminders', label: 'Remind me', type: 'reminders', hint: 'Without a start time, reminders use your default reminder time.' },
  ...(kind === 'event' ? [] : [{ name: 'checklist', label: 'Checklist', type: 'checklist', addLabel: 'Add step' }]),
  { name: 'notes', label: 'Notes', type: 'textarea' },
];

/** Asks which part of a repeating series a change applies to. */
export function ScopeDialog({ verb, onChoose, onClose, busy }) {
  const options = [['this', 'Only this one'], ['future', 'This and future ones'], ['all', 'The entire series']];
  return (
    <Modal title={`${verb} a repeating task`} description="Completed history is kept whichever you choose." onClose={onClose}>
      <div className="grid gap-2">{options.map(([scope, label]) => <Button key={scope} variant="secondary" disabled={busy} onClick={() => onChoose(scope)}>{label}</Button>)}</div>
    </Modal>
  );
}

export function TaskDialog({ item, defaults, onClose }) {
  const today = useToday();
  const kind = item?.kind ?? defaults?.kind ?? 'task';
  const categories = useGet('/categories', { kind: 'task' });
  const names = [...new Set([...(categories.data?.map((c) => c.name) ?? ['Personal']), item?.category].filter(Boolean))];
  const [pending, setPending] = useState(null);
  const save = useAction(({ data, scope }) => saveTask(item, data, scope), { success: item ? 'Changes saved' : kind === 'event' ? 'Event added' : 'Task added', silent: true });
  const record = item ? { ...item, date: item.scheduledDate } : { date: today, ...defaults };
  const submit = async (data) => {
    const body = { ...data, kind };
    if (item?.recurring) {
      // An unchanged rule is left out, so "only this one" doesn't need it.
      if (JSON.stringify(body.recurrence) === JSON.stringify(record.recurrence)) delete body.recurrence;
      setPending(body);
      return;
    }
    await save.mutateAsync({ data: body });
    onClose();
  };
  const choose = async (scope) => {
    try { await save.mutateAsync({ data: pending, scope }); onClose(); }
    catch (err) { setPending(null); throw err; }
  };
  if (pending) {
    return <ScopeDialog verb="Change" busy={save.isPending} onClose={() => setPending(null)} onChoose={choose} />;
  }
  return (
    <Modal title={item ? `Edit ${kind}` : `New ${kind}`} onClose={onClose}>
      <RecordForm fields={fieldsFor(names, kind)} record={record} check={checkTimes} onSubmit={submit} onCancel={onClose} submitLabel={item ? 'Save changes' : `Add ${kind}`} />
      {save.isError && item?.recurring && <p role="alert" className="mt-3 text-sm text-rose">{save.error.message}</p>}
    </Modal>
  );
}

export function DeleteTask({ item, onClose }) {
  const remove = useAction((scope) => deleteTask(item, scope), { success: 'Deleted', onSuccess: onClose });
  if (item.recurring) return <ScopeDialog verb="Delete" busy={remove.isPending} onClose={onClose} onChoose={(s) => remove.mutate(s)} />;
  return (
    <Modal title="Delete this?" onClose={onClose}>
      <p className="text-sm text-muted">“{item.title}” will be removed from your planner.</p>
      <div className="mt-6 flex justify-end gap-2"><Button variant="secondary" onClick={onClose}>Cancel</Button><Button variant="danger" loading={remove.isPending} onClick={() => remove.mutate('all')}>Delete</Button></div>
    </Modal>
  );
}
