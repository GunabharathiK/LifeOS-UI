import { useCallback, useEffect, useRef, useState } from 'react';
import { Copy, Fingerprint, Lock, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { z } from 'zod';
import { RecordForm } from '../../../shared/components/form/record-form.jsx';
import { Button, Card, Modal } from '../../../shared/components/ui/index.jsx';
import { copy, masterPassword, plain, secret } from '../components/inputs.jsx';
import { waitingLogins } from '../handoff.js';
import { strengthOf } from '../lib/strength.js';
import { useVault } from '../vault-context.jsx';

const Screen = ({ icon: Icon, title, text, children }) => (
  <div className="mx-auto max-w-md py-4 sm:py-10">
    <div className="mb-5 text-center">
      <span className="mx-auto mb-4 grid size-16 place-items-center rounded-2xl bg-sage-700 text-white"><Icon className="size-8" aria-hidden /></span>
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1><p className="mt-1 text-sm text-muted">{text}</p>
    </div>
    {waitingLogins().length > 0 && <p role="note" className="mb-4 rounded-xl bg-sun-soft p-4 text-sm text-sun-ink"><strong>Your screenshot shows a login.</strong> Open the vault and it is filled in for you.{waitingLogins().every((i) => !i.onSaved) && ' The picture has stayed in this browser.'}</p>}
    <Card>{children}</Card>
  </div>
);
export const newMasterPassword = [
  masterPassword({ name: 'next', label: 'New master password', strength: true, autoComplete: 'new-password', rule: z.string().min(12, 'Use at least 12 characters').max(200, 'Use at most 200 characters').refine((v) => strengthOf(v).score >= 3, 'This is too easy to guess. Try four or more unrelated words.'), hint: 'At least 12 characters. Use one you use nowhere else, not even for LifeOS.' }),
  masterPassword({ name: 'again', label: 'Type it again', autoComplete: 'new-password' }),
];
export const checkRepeat = ({ next, again }) => (next !== again ? { again: 'The two passwords are different' } : {});
const SETUP = [
  ...newMasterPassword,
  { name: 'withRecovery', label: 'Make a recovery key: a second way in if you forget the master password. You keep it yourself, on paper for example.', type: 'switch', default: true },
  { name: 'understood', label: "I understand that nobody can reset this password. Without it and the recovery key, the vault can't be opened.", type: 'switch', rule: z.literal(true, 'Please confirm this') },
];
export function SetupPage() {
  const { setup } = useVault();
  return (
    <Screen icon={ShieldCheck} title="Set up your vault" text="Choose a master password. Everything in the vault is encrypted with it in this browser before it is saved.">
      <RecordForm fields={SETUP} check={checkRepeat} submitLabel="Create vault" onSubmit={({ next, withRecovery }) => setup({ password: next, withRecovery })} />
    </Screen>
  );
}
const UNLOCK = [masterPassword({ autoFocus: true })];
const RECOVER = [plain({ name: 'using', label: 'Recovery key', required: true, placeholder: 'XXXX-XXXX-…', max: 80 }), ...newMasterPassword];
const ERASE = [secret({ name: 'password', label: 'Your LifeOS password', required: true, autoComplete: 'off' }), plain({ name: 'word', label: 'Type ERASE to confirm', rule: z.literal('ERASE', 'Type ERASE in capital letters') })];
export function EraseDialog({ onClose }) {
  const { erase } = useVault();
  return (
    <Modal title="Erase the whole vault?" onClose={onClose}>
      <p className="mb-4 rounded-lg bg-rose-soft p-3 text-sm text-rose">Every record in the vault is deleted for good, and you start with an empty one. The rest of LifeOS is not affected. If you have a backup file, you can restore it later with the master password it was made with.</p>
      <RecordForm fields={ERASE} submitLabel="Erase everything" onCancel={onClose} onSubmit={async ({ password }) => { await erase(password); toast.success('The vault was erased'); onClose(); }} />
    </Modal>
  );
}
const UNLOCK_AFTER = [masterPassword()]; // no focus, so a phone's keyboard doesn't cover the fingerprint question
function FingerprintUnlock({ device }) {
  const { unlockWithFingerprint, notice } = useVault();
  const [busy, setBusy] = useState(false); const [error, setError] = useState(null);
  const asked = useRef(false);
  const attempt = useCallback(async (quiet) => {
    setBusy(true); setError(null);
    try { await unlockWithFingerprint(device); } catch (err) { if (!quiet) setError(err.message); setBusy(false); }
  }, [unlockWithFingerprint, device]);
  // Asks by itself when the vault is opened, but not right after it was locked.
  useEffect(() => { if (!asked.current && !notice) { asked.current = true; attempt(true); } }, [attempt, notice]);
  return (
    <div className="mb-5 border-b border-line pb-5">
      <Button className="w-full" icon={Fingerprint} loading={busy} onClick={() => attempt(false)}>Unlock with fingerprint or face</Button>
      {error && <p role="alert" className="mt-3 rounded-lg bg-rose-soft p-3 text-sm text-rose">{error}</p>}
    </div>
  );
}
export function LockPage() {
  const { unlock, changePassword, info, notice, fingerprint } = useVault();
  const [mode, setMode] = useState(null);
  return (
    <Screen icon={Lock} title="Vault locked" text={fingerprint ? 'Use your fingerprint or face, or your master password.' : 'Enter your master password to open it. This is not your LifeOS password.'}>
      {notice && <p role="status" className="mb-4 rounded-lg bg-sage-50 p-3 text-sm text-sage-700">{notice}</p>}
      {fingerprint && <FingerprintUnlock device={fingerprint} />}
      <RecordForm fields={fingerprint ? UNLOCK_AFTER : UNLOCK} submitLabel="Unlock vault" onSubmit={({ password }) => unlock(password)} />
      <div className="mt-5 flex flex-wrap gap-x-4 border-t border-line pt-3 text-sm">
        {info.hasRecovery && <button type="button" className="min-h-11 font-medium text-sage-700 underline" onClick={() => setMode('recover')}>Use recovery key</button>}
        <button type="button" className="min-h-11 text-muted underline" onClick={() => setMode('erase')}>{info.hasRecovery ? 'Erase vault' : 'Forgot it? Erase and start again'}</button>
      </div>
      {mode === 'recover' && <Modal title="Use your recovery key" description="Then choose a new master password. Your records stay as they are." onClose={() => setMode(null)}><RecordForm fields={RECOVER} check={checkRepeat} submitLabel="Recover vault" onCancel={() => setMode(null)} onSubmit={({ using, next }) => changePassword({ method: 'recovery', using, next })} /></Modal>}
      {mode === 'erase' && <EraseDialog onClose={() => setMode(null)} />}
    </Screen>
  );
}
/** Shown once. The key exists nowhere else, so it can't be shown again. */
export function RecoveryKeyPage() {
  const { newRecoveryKey, recoveryKeySaved } = useVault();
  return (
    <Screen icon={ShieldCheck} title="Save your recovery key" text="This is the only time it is shown. Write it down and keep it away from this device.">
      <p aria-label="Recovery key" className="rounded-lg bg-sage-50 p-4 text-center font-mono text-lg leading-relaxed font-semibold">{newRecoveryKey}</p>
      <p className="mt-3 text-sm text-muted">Anyone who has this key and access to your LifeOS account can open the vault, so treat it like the master password.</p>
      <div className="mt-5 flex flex-wrap justify-end gap-2"><Button variant="secondary" icon={Copy} onClick={() => copy(newRecoveryKey, 'Recovery key', { secret: true })}>Copy</Button><Button onClick={recoveryKeySaved}>I have saved it</Button></div>
    </Screen>
  );
}
