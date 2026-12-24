import { useContext, useMemo, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { RecordDialog, RecordForm } from '../../../shared/components/form/record-form.jsx';
import { Button, Card, Confirm, IconButton, PageHeader, QueryState, Tabs } from '../../../shared/components/ui/index.jsx';
import { api } from '../../../shared/lib/api.js';
import { useAction, useGet, useRemove } from '../../../shared/lib/query.js';
import { AuthContext, newPasswordRule, PasskeySettings, passwordField } from '../../auth/index.js';

import { NotificationSettings } from '../../notifications/index.js';

const zones = () => { const z = Intl.supportedValuesOf?.('timeZone') ?? []; return [...new Set(['Asia/Kolkata', 'UTC', ...z])]; };
function Profile() {
  const { user, setUser } = useContext(AuthContext);
  const save = useAction((v) => api.patch('/auth/me', v), { success: 'Settings saved', silent: true, onSuccess: (r) => setUser(r.user) });
  const fields = useMemo(() => [
    { name: 'name', label: 'Your name', required: true, max: 80 },
    { name: 'timezone', label: 'Timezone', type: 'select', required: true, options: zones(), hint: 'Times stay as you typed them if you change this.' },
    { name: 'currency', label: 'Currency', type: 'select', required: true, half: true, options: ['INR', 'USD', 'EUR', 'GBP', 'AED', 'SGD'] },
    { name: 'defaultReminderTime', label: 'Default reminder time', type: 'time', required: true, half: true },
    { name: 'budgetWarnPercent', label: 'Warn at % of budget', type: 'number', required: true, min: 10, max: 100, half: true },
    { name: 'outfitRepeatDays', label: 'Avoid repeating outfits within (days)', type: 'number', required: true, max: 60, half: true },
  ], []);
  const record = useMemo(() => ({ name: user.name, timezone: user.timezone, ...user.preferences }), [user]);
  return <RecordForm fields={fields} record={record} onSubmit={({ name, timezone, ...preferences }) => save.mutateAsync({ name, timezone, preferences })} submitLabel="Save settings" />;
}
const PASSWORD = [
  passwordField({ name: 'currentPassword', label: 'Current password', autoComplete: 'current-password' }),
  passwordField({ name: 'newPassword', label: 'New password', autoComplete: 'new-password', rule: newPasswordRule, hint: 'At least 10 characters. Other devices will be signed out.' }),
];
function Security() {
  const { signIn } = useContext(AuthContext);
  const [n, setN] = useState(0);
  const change = useAction((v) => api.post('/auth/password', v), { success: 'Password changed', silent: true });
  const everywhere = useAction(() => api.post('/auth/logout-all'), { onSuccess: () => signIn(null) });
  return (
    <div className="space-y-6">
      <RecordForm key={n} fields={PASSWORD} submitLabel="Change password" onSubmit={async (v) => { await change.mutateAsync(v); setN(n + 1); }} />
      <div className="border-t border-line pt-4"><Button variant="secondary" loading={everywhere.isPending} onClick={() => everywhere.mutate()}>Log out on all devices</Button></div>
    </div>
  );
}
function Categories() {
  const [kind, setKind] = useState('expense');
  const [edit, setEdit] = useState(null);
  const [removing, setRemoving] = useState(null);
  const query = useGet('/categories', { kind });
  const remove = useRemove('/categories', 'Category deleted');
  const top = query.data?.filter((c) => !c.parentId) ?? [];
  const row = (c, sub) => (
    <li key={c.id} className={sub ? 'pl-6' : ''}>
      <div className="flex min-h-11 items-center gap-1 border-b border-line/50"><span className="flex-1">{c.name}</span>
        <IconButton label={`Rename ${c.name}`} icon={Pencil} onClick={() => setEdit(c)} /><IconButton label={`Delete ${c.name}`} icon={Trash2} onClick={() => setRemoving(c)} /></div>
      {!sub && <ul>{query.data.filter((x) => x.parentId === c.id).map((x) => row(x, true))}</ul>}
    </li>
  );
  const fields = [{ name: 'name', label: 'Name', required: true, max: 50 }, ...(kind === 'task' ? [] : [{ name: 'parentId', label: 'Inside', type: 'select', placeholder: 'Top level', options: top.filter((c) => c.id !== edit?.id).map((c) => [c.id, c.name]) }])];
  return (
    <>
      <div className="mb-3 flex flex-wrap justify-between gap-2"><Tabs label="Category type" tabs={[['expense', 'Expense'], ['income', 'Income'], ['task', 'Task']]} value={kind} onChange={setKind} /><Button size="sm" variant="secondary" icon={Plus} onClick={() => setEdit({})}>Add category</Button></div>
      <QueryState query={query}>{() => <ul className="text-sm">{top.map((c) => row(c))}</ul>}</QueryState>
      {edit && <RecordDialog title={edit.id ? 'Edit category' : 'Add category'} path="/categories" record={edit.id ? edit : undefined} fields={fields} transform={(v) => ({ ...v, kind })} onClose={() => setEdit(null)} />}
      {removing && <Confirm title={`Delete ${removing.name}?`} loading={remove.isPending} onClose={() => setRemoving(null)} onConfirm={() => remove.mutate(removing.id, { onSettled: () => setRemoving(null) })}>A category that is in use can't be deleted.</Confirm>}
    </>
  );
}
export const SETTINGS_SECTIONS = [['Profile and preferences', Profile], ['Notifications and app', NotificationSettings], ['Fingerprint and face login', PasskeySettings], ['Categories', Categories], ['Password and sessions', Security]];
export function SettingsPage() {
  return (
    <>
      <PageHeader title="Settings" />
      <div className="grid items-start gap-4 lg:grid-cols-2">{SETTINGS_SECTIONS.map(([title, Section]) => <Card key={title} title={title}><Section /></Card>)}</div>
    </>
  );
}
