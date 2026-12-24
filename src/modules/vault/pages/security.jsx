import { useEffect, useState } from 'react';
import { Download, Fingerprint, Trash2, Upload } from 'lucide-react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { RecordForm } from '../../../shared/components/form/record-form.jsx';
import { Button, Card, ErrorNote, IconButton, Modal, SkeletonList } from '../../../shared/components/ui/index.jsx';
import { api } from '../../../shared/lib/api.js';
import { formatInstant, todayKey } from '../../../shared/lib/dates.js';
import { canUseBiometrics, useUser } from '../../auth/index.js';
import { Categories } from '../components/categories.jsx';
import { masterPassword } from '../components/inputs.jsx';
import { TYPES } from '../types.js';
import { useVault } from '../vault-context.jsx';
import { checkRepeat, EraseDialog, newMasterPassword } from './lock-page.jsx';

const MINUTES = [1, 2, 5, 10, 15, 30, 60];
function AutoLock() {
  const { info, setAutoLock } = useVault();
  return (
    <label className="block text-sm font-medium">Lock after no activity for
      <select className="control mt-1.5" value={info.autoLockMinutes} onChange={(e) => setAutoLock(Number(e.target.value)).then(() => toast.success('Saved'), (err) => toast.error(err.message))}>{MINUTES.map((m) => <option key={m} value={m}>{m} {m === 1 ? 'minute' : 'minutes'}</option>)}</select>
      <span className="mt-2 block text-xs font-normal text-muted">The vault also locks when you leave it, reload the page or close the tab. An unsaved form is lost when it locks.</span>
    </label>
  );
}
const CHANGE = [masterPassword({ name: 'using', label: 'Current master password' }), ...newMasterPassword];
const ASK = [masterPassword({ autoFocus: true })];
function FingerprintCard() {
  const { info, fingerprint, addFingerprint, removeFingerprint } = useVault();
  const [ready, setReady] = useState(null); // null while checking, then unsupported | no-device | yes
  const [ask, setAsk] = useState(false);
  useEffect(() => {
    let on = true;
    (async () => (await canUseBiometrics() ? (await api.get('/auth/passkeys')).length ? 'yes' : 'no-device' : 'unsupported'))().then((r) => on && setReady(r), () => on && setReady('unsupported'));
    return () => { on = false; };
  }, []);
  const remove = (d) => removeFingerprint(d.credentialId).then(() => toast.success('Fingerprint unlock is off for that device'), (err) => toast.error(err.message));
  return (
    <>
      <p className="mb-3 text-sm text-muted">Open the vault without typing the master password. ATM PINs, backups and changes here still ask for it. Anyone who knows this phone's screen lock PIN could open the vault too.</p>
      {info.devices?.length > 0 && <ul className="mb-3 text-sm">{info.devices.map((d) => (
        <li key={d.credentialId} className="flex min-h-12 items-center gap-3 border-b border-line/50"><Fingerprint className="size-5 shrink-0 text-sage-700" aria-hidden /><span className="min-w-0 flex-1 truncate font-medium">{d.name}{d === fingerprint && <span className="font-normal text-muted"> (this device)</span>}</span>
          <IconButton label={`Turn off fingerprint unlock for ${d.name}`} icon={Trash2} onClick={() => remove(d)} /></li>
      ))}</ul>}
      {ready === 'unsupported' && !fingerprint && <p className="text-sm">This browser has no fingerprint or face unlock ready.</p>}
      {ready === 'no-device' && <p className="text-sm">First add this device under <Link to="/settings" className="font-medium text-sage-700 underline">Settings, Fingerprint and face login</Link>. Then come back here.</p>}
      {ready === 'yes' && !fingerprint && <Button variant="secondary" icon={Fingerprint} onClick={() => setAsk(true)}>Turn on for this device</Button>}
      {ask && <Modal title="Turn on fingerprint unlock" onClose={() => setAsk(false)}><RecordForm fields={ASK} submitLabel="Continue" onCancel={() => setAsk(false)} onSubmit={async ({ password }) => { await addFingerprint(password); toast.success('Fingerprint unlock is on'); setAsk(false); }} /></Modal>}
    </>
  );
}
function Password() {
  const { changePassword } = useVault(); const [n, setN] = useState(0);
  return <RecordForm key={n} fields={CHANGE} check={checkRepeat} submitLabel="Change master password" onSubmit={async (v) => { await changePassword(v); toast.success('Master password changed'); setN(n + 1); }} />;
}
function Recovery() {
  const { info, setRecovery } = useVault(); const [ask, setAsk] = useState(null);
  return (
    <>
      <p className="mb-3 text-sm text-muted">{info.hasRecovery ? 'You have a recovery key. Making a new one stops the old one from working.' : 'You have no recovery key. If you forget the master password, the vault stays closed for good.'}</p>
      <div className="flex flex-wrap gap-2"><Button variant="secondary" onClick={() => setAsk('make')}>{info.hasRecovery ? 'Make a new key' : 'Make a recovery key'}</Button>{info.hasRecovery && <Button variant="ghost" className="text-rose" onClick={() => setAsk('remove')}>Remove key</Button>}</div>
      {ask && <Modal title={ask === 'make' ? 'Make a recovery key' : 'Remove the recovery key?'} onClose={() => setAsk(null)}><RecordForm fields={ASK} submitLabel={ask === 'make' ? 'Make key' : 'Remove key'} onCancel={() => setAsk(null)} onSubmit={async ({ password }) => { await setRecovery(password, ask === 'make'); if (ask === 'remove') toast.success('Recovery key removed'); setAsk(null); }} /></Modal>}
    </>
  );
}
const RESTORE = [
  masterPassword({ name: 'filePassword', label: 'Master password of the backup', hint: 'The one you used when the backup was made.' }), masterPassword({ label: 'Current master password' }),
  { name: 'replace', label: 'Replace records that already exist. When off, your current versions are kept and only missing records are added.', type: 'switch' },
];
function Backup() {
  const vault = useVault(); const { timezone } = useUser();
  const [ask, setAsk] = useState(false); const [file, setFile] = useState(null);
  const save = async ({ password }) => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(await vault.backup(password))], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = url; a.download = `lifeos-vault-backup-${todayKey(timezone)}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    toast.success('Encrypted backup downloaded'); setAsk(false);
  };
  const restore = async (v) => {
    const r = await vault.restore({ ...v, text: file.text }, [...vault.records, ...vault.categories].map((x) => x.id));
    toast.success([`${r.restored} ${r.restored === 1 ? 'record' : 'records'} restored`, r.skipped && `${r.skipped} already here`].filter(Boolean).join(', '));
    if (r.damaged) toast.error(`${r.damaged} damaged ${r.damaged === 1 ? 'item was' : 'items were'} left out`, { duration: 15_000 });
    setFile(null);
  };
  return (
    <>
      <p className="mb-3 text-sm text-muted">A backup is one encrypted file. It opens only with the master password you have when you make it, so changing the password later doesn't change old backups. The recovery key doesn't open it.</p>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" icon={Download} onClick={() => setAsk(true)}>Download backup</Button>
        <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-line bg-surface px-4 text-sm font-semibold focus-within:outline-2 focus-within:outline-sage-600 hover:bg-sand/60 sm:min-h-10"><Upload className="size-4" aria-hidden />Restore backup
          <input type="file" accept=".json,application/json" className="sr-only" onChange={async (e) => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; if (f.size > 100e6) toast.error('This file is too large to be a vault backup'); else setFile({ name: f.name, text: await f.text() }); }} /></label>
      </div>
      {ask && <Modal title="Download encrypted backup" onClose={() => setAsk(false)}><RecordForm fields={ASK} submitLabel="Download" onCancel={() => setAsk(false)} onSubmit={save} /></Modal>}
      {file && <Modal title="Restore backup" description={file.name} onClose={() => setFile(null)}><RecordForm fields={RESTORE} submitLabel="Restore" onCancel={() => setFile(null)} onSubmit={restore} /></Modal>}
    </>
  );
}
const EVENTS = {
  'vault.created': 'Vault created', 'vault.unlocked': 'Vault unlocked', 'vault.unlock_failed': 'Wrong master password or recovery key', 'vault.locked': 'Vault locked', 'vault.erased': 'Vault erased', 'vault.password_changed': 'Master password changed', 'vault.recovery_changed': 'Recovery key changed', 'vault.device_added': 'Fingerprint unlock turned on', 'vault.device_removed': 'Fingerprint unlock turned off',
  'record.created': 'Record created', 'record.updated': 'Record updated', 'record.deleted': 'Record deleted', 'backup.created': 'Encrypted backup created', 'backup.restored': 'Backup restored',
};
const REASONS = { inactivity: 'no activity', left: 'left the vault', manual: 'by you' };
export function History() {
  const { history } = useVault(); const { timezone } = useUser(); const [state, setState] = useState({});
  useEffect(() => { let on = true; history().then((rows) => on && setState({ rows }), (error) => on && setState({ error })); return () => { on = false; }; }, [history]);
  if (state.error) return <ErrorNote error={state.error} />;
  if (!state.rows) return <SkeletonList />;
  return (
    <Card title="Activity">
      <p className="mb-2 text-sm text-muted">What happened and when. Names and contents are never recorded.</p>
      <ul className="text-sm">{state.rows.map((e) => (
        <li key={e.id} className="flex flex-wrap justify-between gap-x-4 border-b border-line/50 py-2.5 last:border-0"><span className={e.event === 'vault.unlock_failed' ? 'font-medium text-rose' : 'font-medium'}>{EVENTS[e.event]}<span className="font-normal text-muted">{e.recordType && ` (${TYPES[e.recordType].noun})`}{e.reason && ` (${REASONS[e.reason]})`}{e.count !== null && ` (${e.count} ${e.count === 1 ? 'record' : 'records'})`}</span></span><time className="text-muted">{formatInstant(e.createdAt, timezone)}</time></li>
      ))}</ul>
    </Card>
  );
}
export function Security() {
  const { info } = useVault(); const [erasing, setErasing] = useState(false);
  return (
    <div className="grid items-start gap-4 xl:grid-cols-2">
      <Card title="Fingerprint unlock"><FingerprintCard /></Card>
      <Card title="Automatic lock"><AutoLock /></Card>
      <Card title="Backup and restore"><Backup /></Card>
      <Card title="Change master password"><Password />{info.devices?.length > 0 && <p className="mt-3 text-xs text-muted">Fingerprint unlock turns off when you change it. Turn it on again afterwards.</p>}</Card>
      <div className="space-y-4">
        <Card title="Recovery key"><Recovery /></Card>
        <Card title="Categories"><Categories /></Card>
        <Card title="Erase vault"><p className="mb-3 text-sm text-muted">Deletes every record and the master password.</p><Button variant="danger" onClick={() => setErasing(true)}>Erase vault</Button></Card>
      </div>
      {erasing && <EraseDialog onClose={() => setErasing(false)} />}
    </div>
  );
}
