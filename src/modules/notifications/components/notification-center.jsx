import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, BellOff, Check, Clock, X } from 'lucide-react';
import { toast } from 'sonner';
import { Badge, Button, Empty, IconButton, Modal, QueryState } from '../../../shared/components/ui/index.jsx';
import { api } from '../../../shared/lib/api.js';
import { cn } from '../../../shared/lib/cn.js';
import { formatInstant } from '../../../shared/lib/dates.js';
import { useAction, useGet } from '../../../shared/lib/query.js';
import { useUser } from '../../auth/index.js';

export const useNotificationAction = () => useAction(({ id, ...body }) => api.post(`/notifications/${id}/action`, body), { success: (n) => ({ snoozed: 'Snoozed', done: 'Done' }[n.status]) });

export function NotificationCenter() {
  const user = useUser();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const query = useGet('/notifications', undefined, { refetchInterval: 20_000 });
  const act = useNotificationAction();
  const readAll = useAction(() => api.post('/notifications/read-all'));
  const seen = useRef(null);
  // While the app is open, new reminders also appear as a message on screen.
  useEffect(() => {
    if (!query.data) return;
    const unread = query.data.items.filter((n) => n.status === 'unread');
    const stamp = (n) => `${n.id}:${n.firedAt}`;
    if (seen.current) for (const n of unread) {
      if (!seen.current.has(stamp(n))) toast(n.title, { description: n.body, duration: 15_000, action: { label: 'Snooze 10 min', onClick: () => act.mutate({ id: n.id, action: 'snooze', minutes: 10 }) } });
    }
    seen.current = new Set(unread.map(stamp));
  }, [query.data]); // eslint-disable-line react-hooks/exhaustive-deps
  const unread = query.data?.unread ?? 0;
  const visit = (n) => { if (n.status === 'unread') act.mutate({ id: n.id, action: 'read' }); setOpen(false); navigate(n.link); };
  return (
    <>
      <span className="relative">
        <IconButton label={unread ? `Notifications, ${unread} unread` : 'Notifications'} icon={Bell} onClick={() => setOpen(true)} />
        {unread > 0 && <span aria-hidden className="pointer-events-none absolute top-1 right-0.5 grid min-w-4 place-items-center rounded-full bg-rose px-1 text-[10px] leading-4 font-bold text-white">{unread > 9 ? '9+' : unread}</span>}
      </span>
      {open && (
        <Modal title="Notifications" onClose={() => setOpen(false)}>
          {unread > 0 && <Button size="sm" variant="secondary" className="mb-3" loading={readAll.isPending} onClick={() => readAll.mutate()}>Mark all as read</Button>}
          <QueryState query={query} isEmpty={(d) => !d.items.length} empty={<Empty icon={BellOff} title="No notifications yet">Add a reminder to any task and it will show up here on time.</Empty>}>
            {(d) => <ul className="divide-y divide-line/60">{d.items.map((n) => (
              <li key={n.id} className="flex items-start gap-1 py-3">
                <button type="button" onClick={() => visit(n)} className="min-w-0 flex-1 text-left">
                  <p className={cn('truncate', n.status === 'unread' ? 'font-semibold' : 'text-muted')}>{n.title}</p>
                  <p className="text-sm text-muted">{n.body}</p>
                  <p className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-muted">{formatInstant(n.firedAt, user.timezone)}{n.late && <Badge tone="sun">Late</Badge>}
                    {n.status === 'snoozed' && <Badge>Snoozed until {formatInstant(n.snoozedUntil, user.timezone)}</Badge>}{n.status === 'done' && <Badge tone="sage">Done</Badge>}</p>
                </button>
                {['unread', 'read'].includes(n.status) && <>
                  {n.taskId && <IconButton label={`Mark ${n.title} done`} icon={Check} onClick={() => act.mutate({ id: n.id, action: 'complete' })} />}
                  <IconButton label={`Snooze ${n.title} for 10 minutes`} icon={Clock} onClick={() => act.mutate({ id: n.id, action: 'snooze', minutes: 10 })} /></>}
                <IconButton label={`Dismiss ${n.title}`} icon={X} onClick={() => act.mutate({ id: n.id, action: 'dismiss' })} />
              </li>
            ))}</ul>}
          </QueryState>
        </Modal>
      )}
    </>
  );
}
