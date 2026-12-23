import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Briefcase, Plus, Trash2 } from 'lucide-react';
import { RecordDialog } from '../../../shared/components/form/record-form.jsx';
import { Badge, Button, Card, Empty, Modal, QueryState, Skeleton, Tabs } from '../../../shared/components/ui/index.jsx';
import { api } from '../../../shared/lib/api.js';
import { cn } from '../../../shared/lib/cn.js';
import { diffDays, formatDate, formatInstant, formatTime, relativeDay } from '../../../shared/lib/dates.js';
import { useAction, useGet, useRemove } from '../../../shared/lib/query.js';
import { useOpenRecord } from '../../../shared/lib/use-open.js';
import { useToday, useUser } from '../../auth/index.js';
import { FileList } from '../../files/index.js';
import { APPLICATION_FIELDS, STATUSES, statusOf } from '../data.js';
import { ResultBadge, External } from '../components/career-parts.jsx';

function ApplicationDetail({ id, onClose }) {
  const user = useUser();
  const navigate = useNavigate();
  const q = useGet(`/career/applications/${id}/detail`);
  const [editing, setEditing] = useState(false);
  const [removing, setRemoving] = useState(false);
  const remove = useRemove('/career/applications', 'Application deleted');
  if (editing) return <RecordDialog title="Edit application" path="/career/applications" record={q.data.application} fields={APPLICATION_FIELDS} onClose={() => setEditing(false)} wide />;
  return (
    <Modal title={q.data ? `${q.data.application.company}: ${q.data.application.title}` : 'Application'} onClose={onClose} wide>
      <QueryState query={q}>{({ application: a, interviews, assessments }) => (
        <div className="space-y-5 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={statusOf(a.status)[2]}>{statusOf(a.status)[1]}</Badge>
            {[a.location, a.salary, a.appliedDate && `Applied ${formatDate(a.appliedDate)}`].filter(Boolean).map((t) => <span key={t} className="text-muted">{t}</span>)}
          </div>
          <div className="flex flex-wrap gap-x-4">{a.url && <External href={a.url}>Job link</External>}{a.website && <External href={a.website}>Website</External>}{a.contactEmail && <a className="inline-flex min-h-9 items-center font-medium text-sage-700 underline" href={`mailto:${a.contactEmail}`}>{a.contactName || a.contactEmail}</a>}</div>
          {a.description && <div><h3 className="font-semibold">Job description</h3><p className="mt-1 whitespace-pre-wrap text-muted">{a.description}</p></div>}
          {a.notes && <div><h3 className="font-semibold">Notes</h3><p className="mt-1 whitespace-pre-wrap text-muted">{a.notes}</p></div>}
          {[['Interviews', interviews, 'interviews', (i) => [i.round || 'Interview', `${formatDate(i.date)} ${formatTime(i.startTime)}`, i.result]], ['Assessments', assessments, 'assessments', (x) => [x.name, x.deadline ? `Due ${formatDate(x.deadline)}` : formatDate(x.date), x.status === 'pending' ? 'pending' : x.result === 'pending' ? x.status : x.result]]].map(([title, rows, path, cells]) => rows.length > 0 && (
            <div key={title}><h3 className="font-semibold">{title}</h3><ul>{rows.map((r) => { const [name, when, res] = cells(r); return <li key={r.id}><Link to={`/career/${path}?open=${r.id}`} className="flex min-h-11 items-center justify-between gap-2 border-b border-line/60"><span className="font-medium">{name}</span><span className="flex items-center gap-2 text-muted">{when}<ResultBadge value={res} /></span></Link></li>; })}</ul></div>
          ))}
          <FileList ids={a.attachments} />
          <div><h3 className="font-semibold">History</h3><ol className="mt-1 space-y-1 text-muted">{[...a.history].reverse().map((h, i) => <li key={i}>{statusOf(h.status)[1]}, {formatInstant(h.at, user.timezone)}</li>)}</ol></div>
          {removing ? (
            <div role="alertdialog" aria-label="Confirm delete" className="rounded-xl bg-rose-soft p-4"><p>Delete this application? Its interviews and assessments stay, without the link.</p>
              <div className="mt-3 flex gap-2"><Button variant="danger" size="sm" loading={remove.isPending} onClick={() => remove.mutate(id, { onSuccess: onClose })}>Delete</Button><Button variant="secondary" size="sm" onClick={() => setRemoving(false)}>Keep</Button></div></div>
          ) : (
            <div className="flex flex-wrap justify-end gap-2"><Button variant="ghost" className="text-rose" icon={Trash2} onClick={() => setRemoving(true)}>Delete</Button><Button variant="secondary" onClick={() => navigate(`/career/interviews?new=1&application=${id}`)}>Add interview</Button><Button onClick={() => setEditing(true)}>Edit</Button></div>
          )}
        </div>
      )}</QueryState>
    </Modal>
  );
}

export function Applications() {
  const today = useToday();
  const state = useOpenRecord('/career/applications');
  const [view, setView] = useState('board');
  const [q, setQ] = useState('');
  const [over, setOver] = useState(null);
  const query = useGet('/career/applications');
  const move = useAction(({ id, status }) => api.patch(`/career/applications/${id}`, { status }), { success: (a) => `${a.company} moved to ${statusOf(a.status)[1]}` });
  const match = (a) => `${a.company} ${a.title} ${a.location}`.toLowerCase().includes(q.trim().toLowerCase());
  const followUp = (a) => a.followUpDate && diffDays(a.followUpDate, today) <= 3 && !['selected', 'rejected', 'withdrawn'].includes(a.status) && <Badge tone={a.followUpDate < today ? 'rose' : 'sun'}>Follow up {relativeDay(a.followUpDate, today).toLowerCase()}</Badge>;
  const statusSelect = (a) => <select aria-label={`Status of ${a.company}`} className="control min-h-9 py-1 text-sm sm:min-h-8" value={a.status} onChange={(e) => move.mutate({ id: a.id, status: e.target.value })}>{STATUSES.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>;
  return (
    <>
      <div className="mb-4 flex flex-wrap gap-2">
        <Tabs label="View" tabs={[['board', 'Board'], ['list', 'List']]} value={view} onChange={setView} />
        <input type="search" aria-label="Filter applications" placeholder="Filter" className="control min-w-0 flex-1 sm:max-w-64" value={q} onChange={(e) => setQ(e.target.value)} />
        <Link to="/calendar?view=agenda" className="inline-flex min-h-10 items-center px-2 text-sm font-medium text-sage-700 underline">Calendar view</Link>
        <Button icon={Plus} className="sm:ml-auto" onClick={state.create}>Add application</Button>
      </div>
      <QueryState query={query} loading={<Skeleton className="h-96" />} empty={<Card><Empty icon={Briefcase} title="No applications yet" action={<div className="flex flex-wrap justify-center gap-2"><Button icon={Plus} onClick={state.create}>Add application</Button></div>}>Track each role from interested to selected. Interviews and deadlines go to your calendar.</Empty></Card>}>{(all) => {
        const rows = all.filter(match);
        if (view === 'list') {
          return <Card className="p-0 sm:p-0"><ul className="divide-y divide-line/60">{rows.map((a) => (
            <li key={a.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2"><button type="button" className="min-h-11 min-w-0 flex-1 basis-52 text-left" onClick={() => state.open(a.id)}><span className="block truncate font-medium">{a.company}</span><span className="block truncate text-sm text-muted">{a.title}{a.appliedDate && `, applied ${formatDate(a.appliedDate)}`}</span></button>{followUp(a)}<div className="w-36">{statusSelect(a)}</div></li>
          ))}</ul>{!rows.length && <p className="p-4 text-sm text-muted">Nothing matches this filter.</p>}</Card>;
        }
        return (
          <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-3 sm:-mx-6 sm:px-6">{STATUSES.map(([id, name]) => {
            const column = rows.filter((a) => a.status === id);
            return (
              <section key={id} aria-label={name} onDragOver={(e) => { e.preventDefault(); setOver(id); }} onDragLeave={() => setOver(null)} onDrop={(e) => { e.preventDefault(); setOver(null); const drag = e.dataTransfer.getData('text/plain'); if (all.some((a) => a.id === drag && a.status !== id)) move.mutate({ id: drag, status: id }); }}
                className={cn('w-64 shrink-0 snap-start rounded-2xl bg-sand/70 p-2.5', over === id && 'outline-2 outline-sage-500')}>
                <h2 className="flex justify-between px-1.5 pb-2 text-sm font-semibold">{name}<span className="font-normal text-muted">{column.length}</span></h2>
                <ul className="min-h-16 space-y-2">{column.map((a) => (
                  <li key={a.id} draggable onDragStart={(e) => { e.dataTransfer.setData('text/plain', a.id); e.dataTransfer.effectAllowed = 'move'; }} className="cursor-grab rounded-xl bg-surface p-3 shadow-card">
                    <button type="button" onClick={() => state.open(a.id)} className="w-full text-left"><span className="block font-semibold">{a.company}</span><span className="block text-sm text-muted">{a.title}</span></button>
                    <div className="my-2">{followUp(a)}</div>{statusSelect(a)}
                  </li>
                ))}</ul>
              </section>
            );
          })}</div>
        );
      }}</QueryState>
      {state.isNew && <RecordDialog title="Add application" path="/career/applications" fields={APPLICATION_FIELDS} onClose={state.close} wide />}
      {state.id && <ApplicationDetail id={state.id} onClose={state.close} />}
    </>
  );
}
