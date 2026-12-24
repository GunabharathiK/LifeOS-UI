import { useContext, useMemo } from 'react';
import { RecordForm } from '../../../shared/components/form/record-form.jsx';
import { Button } from '../../../shared/components/ui/index.jsx';
import { api } from '../../../shared/lib/api.js';
import { useAction } from '../../../shared/lib/query.js';
import { AuthContext } from '../../auth/index.js';
import { listModules } from '../../../shared/lib/module-registry.js';
import { useInstall } from '../../../shared/lib/pwa.js';
import { usePush } from '../use-push.js';

const remindable = () => listModules().filter((m) => m.schedules || m.name === 'planner');
const PUSH_TEXT = {
  loading: 'Checking this browser…', unsupported: "This browser can't receive notifications. On iPhone, add the app to your Home Screen first.",
  'no-worker': 'Background notifications work in the installed production build, not in development mode.',
  denied: 'Notifications are blocked. Allow them for this site in your browser settings, then reload.',
  off: 'Get reminders on this device even when the app is closed.', on: 'This device receives reminders even when the app is closed.',
};
export function NotificationSettings() {
  const { user, setUser } = useContext(AuthContext);
  const push = usePush();
  const install = useInstall();
  const toggle = useAction(() => (push.state === 'on' ? push.disable() : push.enable()));
  const test = useAction(() => api.post('/notifications/push/test'), { success: (r) => (r.sent ? 'Test sent' : 'No device received the test. Turn notifications off and on again.') });
  const save = useAction((notifications) => api.patch('/auth/me', { preferences: { notifications } }), { success: 'Settings saved', silent: true, onSuccess: (r) => setUser(r.user) });
  const fields = useMemo(() => [
    { name: 'inApp', label: 'Show in the notification center', type: 'switch' },
    { name: 'push', label: 'Send to my devices', type: 'switch' },
    { name: 'quietFrom', label: 'Quiet from', type: 'time', half: true, hint: 'No device alerts in this period.' },
    { name: 'quietTo', label: 'Quiet until', type: 'time', half: true },
    { name: 'mutedModules', label: 'Remind me about', type: 'files', hint: 'Untick a section to stop its reminders.', render: ({ value, onChange }) => (
      <div className="grid grid-cols-2 gap-x-3">{remindable().map((m) => (
        <label key={m.name} className="flex min-h-10 items-center gap-2 text-sm"><input type="checkbox" className="size-5 accent-sage-600" checked={!value.includes(m.name)} onChange={(e) => onChange(e.target.checked ? value.filter((x) => x !== m.name) : [...value, m.name])} />{m.label}</label>
      ))}</div>) },
  ], []);
  const muted = user.preferences.notifications.mutedModules;
  const silent = !user.preferences.notifications.push || remindable().every((m) => muted.includes(m.name));
  return (
    <div className="space-y-5">
      {silent && <p role="status" className="rounded-xl bg-sun-soft p-4 text-sm text-sun-ink">Your reminders are turned off, so no device will get them. Turn on “Send to my devices” and tick at least one section below, then save.</p>}
      <div className="rounded-xl bg-sage-50 p-4">
        <p className="text-sm">{PUSH_TEXT[push.state]}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {['on', 'off'].includes(push.state) && <Button size="sm" variant={push.state === 'on' ? 'secondary' : 'primary'} loading={toggle.isPending} onClick={() => toggle.mutate()}>{push.state === 'on' ? 'Turn off on this device' : 'Turn on notifications'}</Button>}
          {push.state === 'on' && <Button size="sm" variant="secondary" loading={test.isPending} onClick={() => test.mutate()}>Send a test</Button>}
          {install && <Button size="sm" variant="secondary" onClick={install}>Install the app</Button>}
        </div>
      </div>
      <RecordForm fields={fields} record={user.preferences.notifications} onSubmit={(v) => save.mutateAsync(v)} submitLabel="Save notification settings"
        check={(v) => (!!v.quietFrom !== !!v.quietTo ? { quietTo: 'Set both times, or neither' } : {})} />
    </div>
  );
}
