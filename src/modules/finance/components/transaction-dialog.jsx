import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { RecordForm } from '../../../shared/components/form/record-form.jsx';
import { Button, Confirm, ErrorNote, Modal, SkeletonList, Tabs } from '../../../shared/components/ui/index.jsx';
import { api } from '../../../shared/lib/api.js';
import { useAction, useRemove } from '../../../shared/lib/query.js';
import { useToday } from '../../auth/index.js';
import { TYPE_NAMES, checkTransaction, transactionFields, useFinanceLists } from '../data.js';

export const newKey = () => (crypto.randomUUID ? crypto.randomUUID() : Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join(''));

export function TransactionDialog({ record, defaults, onClose }) {
  const today = useToday();
  const lists = useFinanceLists();
  const [type, setType] = useState(record?.type ?? defaults?.type ?? 'expense');
  const [duplicate, setDuplicate] = useState(null);
  const [removing, setRemoving] = useState(false);
  // One key per opened form: pressing Save twice, or retrying after a lost connection, can't record it twice.
  const [key] = useState(newKey);
  const save = useAction((v) => (record ? api.patch(`/finance/transactions/${record.id}`, v) : api.post('/finance/transactions', { ...v, idempotencyKey: key })), { success: record ? 'Changes saved' : `${TYPE_NAMES[type]} added`, silent: true });
  const remove = useRemove('/finance/transactions', 'Deleted. Balances are updated.');
  const active = lists.accounts.filter((a) => a.status === 'active');
  const initial = useMemo(() => record ?? { date: today, accountId: active.length === 1 ? active[0].id : undefined, ...defaults }, [lists.ready]); // eslint-disable-line react-hooks/exhaustive-deps
  const submit = async (v, allowDuplicate) => {
    try { await save.mutateAsync({ ...v, type, ...(allowDuplicate && { allowDuplicate }) }); onClose(); }
    catch (err) { if (err.code !== 'POSSIBLE_DUPLICATE') throw err; setDuplicate({ values: v, message: err.message }); }
  };
  if (removing) return <Confirm title={`Delete “${record.title}”?`} loading={remove.isPending} onClose={() => setRemoving(false)} onConfirm={() => remove.mutate(record.id, { onSuccess: onClose })}>The account balance will be corrected.</Confirm>;
  if (duplicate) return <Confirm title="Already recorded?" variant="primary" confirmLabel="Add anyway" loading={save.isPending} onClose={() => setDuplicate(null)} onConfirm={() => submit(duplicate.values, true)}>{duplicate.message}</Confirm>;
  return (
    <Modal title={record ? `Edit ${TYPE_NAMES[type].toLowerCase()}` : 'Add transaction'} onClose={onClose}>
      {lists.error ? <ErrorNote error={lists.error} /> : !lists.ready ? <SkeletonList /> : !active.length ? (
        <p className="text-sm">Add an account first, such as your bank or cash. <Link to="/finance/accounts?new=1" className="font-medium text-sage-700 underline" onClick={onClose}>Add an account</Link></p>
      ) : (
        <><Tabs label="Type" className="mb-4" tabs={Object.entries(TYPE_NAMES)} value={type} onChange={setType} />
          <RecordForm key={type} resetKey={type} fields={transactionFields(type, lists, record)} record={initial} check={checkTransaction} onSubmit={(v) => submit(v)} onCancel={onClose} submitLabel={record ? 'Save changes' : `Add ${TYPE_NAMES[type].toLowerCase()}`} footer={record && <Button variant="ghost" className="mr-auto text-rose" onClick={() => setRemoving(true)}>Delete</Button>} /></>
      )}
    </Modal>
  );
}
