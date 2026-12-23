import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowUpRight, Bell, Check, ChevronDown, Pencil, Repeat, SkipForward, Trash2, Undo2 } from 'lucide-react';
import { ActionMenu, Badge } from '../../../shared/components/ui/index.jsx';
import { cn } from '../../../shared/lib/cn.js';
import { formatDay, formatTime } from '../../../shared/lib/dates.js';
import { moduleLabel, moduleTone, recordLink } from '../../../shared/lib/module-registry.js';
import { DeleteTask, TaskDialog } from './task-dialog.jsx';
import { useChecklist, useTaskStatus } from '../data.js';

export function ChecklistItems({ item }) {
  const check = useChecklist();
  return (
    <ul className="space-y-0.5">
      {item.checklist.map((c) => (
        <li key={c.id} className="flex items-center gap-2">
          <label className="flex min-h-10 flex-1 cursor-pointer items-center gap-3 text-sm">
            <input type="checkbox" className="size-5 accent-sage-600" checked={c.done} disabled={check.isPending} onChange={(e) => check.mutate({ item, itemId: c.id, done: e.target.checked })} />
            <span className={cn(c.done && 'text-muted line-through')}>{c.title}</span>
          </label>
          {c.link && <Link to={c.link} className="text-sm font-medium text-sage-700 underline">Open</Link>}
        </li>
      ))}
    </ul>
  );
}

/** plain: for a list that already says which module it is and whether entries are late. */
export function TaskRow({ item, showDate, onSnooze, plain }) {
  const [dialog, setDialog] = useState(null);
  const [open, setOpen] = useState(false);
  const status = useTaskStatus();
  const navigate = useNavigate();
  const link = recordLink(item);
  const done = item.status === 'completed';
  const skipped = item.status === 'skipped';
  const set = (s) => status.mutate({ item, status: s });
  const left = item.checklist.filter((c) => !c.done).length;
  return (
    <li className="border-b border-line/60 py-2 last:border-0">
      <div className="flex items-center gap-3">
        <button type="button" role="checkbox" aria-checked={done} aria-label={`Mark ${item.title} as ${done ? 'not done' : 'done'}`} disabled={status.isPending} onClick={() => set(done ? 'pending' : 'completed')}
          className="-m-2 grid size-11 shrink-0 place-items-center">
          <span className={cn('grid size-6 place-items-center rounded-full border-2 border-sage-300', done && 'border-sage-600 bg-sage-600 text-white')}>{done && <Check className="size-4" strokeWidth={3} aria-hidden />}</span>
        </button>
        <div className="min-w-0 flex-1">
          <p className={cn('truncate font-medium', (done || skipped) && 'text-muted line-through')}>{item.title}</p>
          <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-muted">
            {!plain && <span className={cn('size-2 rounded-full', moduleTone(item.module))} aria-hidden />}
            {showDate && <span>{formatDay(item.scheduledDate)}</span>}
            {item.startTime && <span>{formatTime(item.startTime)}{item.endTime && ` to ${formatTime(item.endTime)}`}</span>}
            {!plain && <span>{link ? moduleLabel(item.module) : item.category}</span>}
            {!plain && item.recurring && <Repeat className="size-3.5" aria-label="Repeats" />}
            {item.priority === 'high' && !done && <Badge tone="sun">High priority</Badge>}
            {!plain && item.overdue && <Badge tone="rose">Overdue</Badge>}
            {!plain && item.missed && <Badge>Missed</Badge>}
            {!plain && skipped && <Badge>Skipped</Badge>}
          </p>
        </div>
        {item.checklist.length > 0 && (
          <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex min-h-10 items-center gap-1 rounded-lg px-2 text-sm text-muted hover:bg-sand">
            {item.checklist.length - left}/{item.checklist.length}<ChevronDown className={cn('size-4 transition-transform', open && 'rotate-180')} aria-hidden /><span className="sr-only">steps done</span>
          </button>
        )}
        <ActionMenu label={`Actions for ${item.title}`} items={[
          link ? { label: `Open in ${moduleLabel(item.module)}`, icon: ArrowUpRight, onSelect: () => navigate(link) } : { label: 'Edit or reschedule', icon: Pencil, onSelect: () => setDialog('edit') },
          onSnooze && !done && !skipped && { label: 'Remind me in 10 minutes', icon: Bell, onSelect: () => onSnooze(item) },
          item.status === 'pending' ? { label: 'Skip', icon: SkipForward, onSelect: () => set('skipped') } : { label: 'Mark as not done', icon: Undo2, onSelect: () => set('pending') },
          !link && { label: 'Delete', icon: Trash2, danger: true, onSelect: () => setDialog('delete') },
        ]} />
      </div>
      {open && <div className="mt-1 ml-10">{item.notes && <p className="mb-1 text-sm text-muted">{item.notes}</p>}<ChecklistItems item={item} /></div>}
      {dialog === 'edit' && <TaskDialog item={item} onClose={() => setDialog(null)} />}
      {dialog === 'delete' && <DeleteTask item={item} onClose={() => setDialog(null)} />}
    </li>
  );
}
export const TaskList = ({ items, ...props }) => <ul>{items.map((t) => <TaskRow key={t.id} item={t} {...props} />)}</ul>;
