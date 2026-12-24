import { useMutation, useQuery } from '@tanstack/react-query';
import { Fingerprint } from 'lucide-react';
import { z } from 'zod';
import { api } from '../../../shared/lib/api.js';
import { RecordForm } from '../../../shared/components/form/record-form.jsx';
import { Button, Skeleton } from '../../../shared/components/ui/index.jsx';
import { biometricLogin, canUseBiometrics } from '../passkeys.js';

const raw = { toForm: (v) => v ?? '', fromForm: (v) => v };
export const passwordField = (props) => ({
  convert: raw, rule: z.string().min(1, `${props.label} is required`), ...props,
  render: ({ id, value, onChange }) => <input id={id} type="password" autoComplete={props.autoComplete} className="control" value={value} onChange={(e) => onChange(e.target.value)} />,
});
export const newPasswordRule = z.string().min(10, 'Use at least 10 characters').max(72, 'Use at most 72 characters');
/** 98765 43210, 098765-43210 and +91 98765 43210 all become 9876543210, as the server stores it. */
const toPhone = (v) => v.replace(/[\s()-]/g, '').replace(/^(?:\+?91|0)(?=\d{10}$)/, '');
const phone = {
  name: 'phone', label: 'Mobile number', convert: { toForm: (v) => v ?? '', fromForm: toPhone },
  rule: z.string().regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit mobile number'),
  render: ({ id, value, onChange }) => <input id={id} type="tel" inputMode="tel" autoComplete="username" className="control" value={value} onChange={(e) => onChange(e.target.value)} />,
};
const LOGIN = [phone, passwordField({ name: 'password', label: 'Password', autoComplete: 'current-password' })];
const REGISTER = [
  { name: 'name', label: 'Your name', required: true, max: 80, autoComplete: 'name' }, phone,
  passwordField({ name: 'password', label: 'Password', autoComplete: 'new-password', rule: newPasswordRule, hint: 'At least 10 characters.' }),
];

export function AuthPage({ onSignedIn }) {
  const status = useQuery({ queryKey: ['auth-status'], queryFn: () => api.get('/auth/status') });
  const isNew = status.data?.registrationOpen;
  const able = useQuery({ queryKey: ['biometrics-available'], queryFn: canUseBiometrics, staleTime: Infinity });
  const biometric = useMutation({ mutationFn: biometricLogin, onSuccess: onSignedIn, networkMode: 'always' });
  return (
    <main className="grid min-h-dvh place-items-center p-4">
      <div className="w-full max-w-sm">
        <img src="/icon.svg" alt="" className="mb-5 size-12" />
        <h1 className="text-2xl font-semibold tracking-tight">{isNew ? 'Set up your organizer' : 'Welcome back'}</h1>
        <p className="mt-1 mb-6 text-muted">{isNew ? 'This creates the owner account. Registration closes afterwards.' : 'Log in to see your day.'}</p>
        {able.data && status.data?.passkeys && !isNew && (
          <div className="mb-6 border-b border-line pb-6">
            <Button className="w-full" icon={Fingerprint} loading={biometric.isPending} onClick={() => biometric.mutate()}>Use fingerprint or face</Button>
            {biometric.isError && <p role="alert" className="mt-3 rounded-lg bg-rose-soft p-3 text-sm text-rose">{biometric.error.message}</p>}
          </div>
        )}
        {status.isPending ? <Skeleton className="h-56" /> : (
          <RecordForm key={String(isNew)} fields={isNew ? REGISTER : LOGIN} submitLabel={isNew ? 'Create account' : 'Log in'}
            onSubmit={async (v) => onSignedIn((await api.post(isNew ? '/auth/register' : '/auth/login', v)).user)} />
        )}
      </div>
    </main>
  );
}
