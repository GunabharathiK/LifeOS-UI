import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Fingerprint, Trash2 } from 'lucide-react';
import { RecordForm } from '../../../shared/components/form/record-form.jsx';
import { Button, Confirm, IconButton, Modal, QueryState } from '../../../shared/components/ui/index.jsx';
import { api } from '../../../shared/lib/api.js';
import { useAction, useGet } from '../../../shared/lib/query.js';
import { lockEnabled, setLockEnabled } from '../app-lock.jsx';
import { addThisDevice, canUseBiometrics, deviceName } from '../passkeys.js';
import { passwordField } from '../pages/auth-page.jsx';

const FIELDS = [
  { name: 'name', label: 'Device name', required: true, max: 60 },
  passwordField({ name: 'password', label: 'Your password', autoComplete: 'current-password' }),
  { name: 'lock', label: 'Also ask when I open the app', type: 'switch', default: true },
];
const shortDate = (d) => new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

export function PasskeySettings() {
  const devices = useGet('/auth/passkeys');
  const able = useQuery({ queryKey: ['biometrics-available'], queryFn: canUseBiometrics, staleTime: Infinity });
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState(null);
  const [lock, setLock] = useState(lockEnabled);
  const changeLock = (on) => { setLockEnabled(on); setLock(on); };
  const add = useAction(addThisDevice, { success: 'Fingerprint or face login is on', silent: true });
  const remove = useAction((id) => api.delete(`/auth/passkeys/${id}`), { success: 'Device removed' });
  const record = useMemo(() => ({ name: deviceName() }), []);
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">Log in without typing your password. Your fingerprint or face never leaves your device.</p>
      <QueryState query={devices}>{(list) => list.length > 0 && (
        <ul className="text-sm">{list.map((d) => (
          <li key={d.id} className="flex min-h-12 items-center gap-3 border-b border-line/50">
            <Fingerprint className="size-5 shrink-0 text-sage-700" aria-hidden />
            <span className="min-w-0 flex-1"><span className="block truncate font-medium">{d.name}</span><span className="text-muted">{d.lastUsedAt ? `Last used ${shortDate(d.lastUsedAt)}` : `Added ${shortDate(d.createdAt)}`}</span></span>
            <IconButton label={`Remove ${d.name}`} icon={Trash2} onClick={() => setRemoving(d)} />
          </li>
        ))}</ul>
      )}</QueryState>
      {(lock || devices.data?.length > 0) && able.data && (
        <label className="flex min-h-10 items-center gap-2 text-sm"><input type="checkbox" className="size-5 accent-sage-600" checked={lock} onChange={(e) => changeLock(e.target.checked)} />Ask when I open the app on this device, or return after 5 minutes</label>
      )}
      {able.data === false && <p className="text-sm">This browser has no fingerprint or face unlock ready. Turn on a screen lock with fingerprint or face in your device settings, then come back.</p>}
      {able.data && <Button variant="secondary" icon={Fingerprint} onClick={() => setAdding(true)}>Add this device</Button>}
      {adding && (
        <Modal title="Add fingerprint or face login" onClose={() => setAdding(false)}>
          <RecordForm fields={FIELDS} record={record} submitLabel="Continue" onCancel={() => setAdding(false)}
            onSubmit={async ({ lock: ask, ...v }) => { await add.mutateAsync(v); if (ask) changeLock(true); setAdding(false); }} />
        </Modal>
      )}
      {removing && <Confirm title={`Remove ${removing.name}?`} confirmLabel="Remove" loading={remove.isPending} onClose={() => setRemoving(null)}
        onConfirm={() => remove.mutate(removing.id, { onSuccess: () => { if (devices.data.length === 1) changeLock(false); }, onSettled: () => setRemoving(null) })}>It will need the mobile number and password to log in.</Confirm>}
    </div>
  );
}
