import { useSearchParams } from 'react-router-dom';
import { CalendarClock, ClipboardCheck, Plus } from 'lucide-react';
import { RecordDialogs } from '../../../shared/components/record-page.jsx';
import { Button, Card, Empty, QueryState } from '../../../shared/components/ui/index.jsx';
import { api } from '../../../shared/lib/api.js';
import { formatTime, relativeDay } from '../../../shared/lib/dates.js';
import { useAction, useGet } from '../../../shared/lib/query.js';
import { useOpenRecord } from '../../../shared/lib/use-open.js';
import { useToday } from '../../auth/index.js';
import { assessmentFields, checkAssessment, checkInterview, cleanEvent, interviewFields } from '../data.js';
import { ResultBadge, External } from '../components/career-parts.jsx';

export function EventList({ kind }) {
  const today = useToday();
  const isInterview = kind === 'interviews';
  const path = `/career/${kind}`;
  const state = useOpenRecord(path);
  const [params] = useSearchParams();
  const query = useGet(path);
  const apps = useGet('/career/applications');
  const from = apps.data?.find((a) => a.id === params.get('application'));
  const dateOf = (r) => (isInterview ? r.date : r.deadline ?? r.date);
  const open = (r) => (isInterview ? r.result : r.status) === 'pending' && dateOf(r) >= today;
  const noun = isInterview ? 'interview' : 'assessment';
  const row = (r) => (
    <li key={r.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-line/60 py-2 last:border-0">
      <button type="button" onClick={() => state.open(r.id)} className="min-h-11 min-w-0 flex-1 basis-52 text-left"><span className="block truncate font-medium">{r.company}{isInterview ? r.round && `, ${r.round}` : `: ${r.name}`}</span>
        <span className="block text-sm text-muted">{!isInterview && r.deadline && 'Due '}{relativeDay(dateOf(r), today)}{isInterview ? r.startTime && ` at ${formatTime(r.startTime)}` : r.deadlineTime && ` by ${formatTime(r.deadlineTime)}`}{r.position && `, ${r.position}`}</span></button>
      {isInterview && r.checklist.length > 0 && <span className="text-sm text-muted">{r.checklist.filter((c) => c.done).length}/{r.checklist.length} prepared</span>}
      {r.url && open(r) && <External href={r.url}>{isInterview ? 'Join' : 'Open'}</External>}
      <ResultBadge value={isInterview ? r.result : r.result !== 'pending' ? r.result : r.status} />
    </li>
  );
  const fields = apps.data ? (isInterview ? interviewFields(apps.data) : assessmentFields(apps.data)) : null;
  return (
    <>
      <div className="mb-4 flex flex-wrap justify-end gap-2"><Button icon={Plus} onClick={state.create}>Add {noun}</Button></div>
      <QueryState query={query} empty={<Card><Empty icon={isInterview ? CalendarClock : ClipboardCheck} title={`No ${kind} yet`} action={<Button icon={Plus} onClick={state.create}>Add {noun}</Button>}>It will appear in your calendar, with reminders the day before and an hour before.</Empty></Card>}>{(rows) => {
        const up = rows.filter(open).reverse();
        const past = rows.filter((r) => !open(r));
        return <div className="space-y-4"><Card title="Upcoming">{up.length ? <ul>{up.map(row)}</ul> : <p className="text-sm text-muted">Nothing coming up</p>}</Card>{past.length > 0 && <Card title="Past and closed"><ul>{past.map(row)}</ul></Card>}</div>;
      }}</QueryState>
      {fields && <RecordDialogs state={state} path={path} noun={noun} fields={fields} wide defaults={from && { applicationId: from.id, company: from.company, position: from.title }} transform={cleanEvent} check={isInterview ? checkInterview : checkAssessment} warning="It will also be removed from your calendar.">
        {isInterview && ((r) => r.checklist.length > 0 && <PrepChecklist interview={r} />)}
      </RecordDialogs>}
    </>
  );
}

function PrepChecklist({ interview }) {
  const save = useAction((checklist) => api.patch(`/career/interviews/${interview.id}`, { checklist }));
  return (
    <fieldset className="rounded-xl bg-sage-50 px-4 py-2"><legend className="sr-only">Preparation</legend>{interview.checklist.map((c) => (
      <label key={c.id} className="flex min-h-10 items-center gap-3 text-sm"><input type="checkbox" className="size-5 accent-sage-600" checked={c.done} disabled={save.isPending} onChange={(e) => save.mutate(interview.checklist.map((x) => (x.id === c.id ? { ...x, done: e.target.checked } : x)))} />{c.title}</label>
    ))}</fieldset>
  );
}
