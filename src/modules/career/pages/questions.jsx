import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Library, Plus, Trash2 } from 'lucide-react';
import { RecordDialog } from '../../../shared/components/form/record-form.jsx';
import { Badge, Button, Card, Empty, IconButton, QueryState } from '../../../shared/components/ui/index.jsx';
import { useGet, useRemove } from '../../../shared/lib/query.js';

const QUESTION_FIELDS = [
  { name: 'title', label: 'Question', type: 'textarea', rows: 2, required: true, max: 500 }, { name: 'topic', label: 'Topic', max: 60, half: true, placeholder: 'React, SQL, HR…' },
  { name: 'confidence', label: 'How well do you know it?', type: 'select', required: true, default: 'new', options: [['new', 'New'], ['practising', 'Practising'], ['confident', 'Confident']], half: true }, { name: 'body', label: 'Your answer', type: 'textarea', rows: 8, max: 20000 },
];

export function Questions() {
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const [topic, setTopic] = useState('');
  const [edit, setEdit] = useState(null);
  const query = useGet('/notes', { kind: 'question' });
  const remove = useRemove('/notes', 'Question deleted');
  return (
    <>
      <div className="mb-4 flex flex-wrap gap-2">
        <input type="search" aria-label="Search questions" placeholder="Search questions" className="control flex-1 sm:max-w-72" value={q} onChange={(e) => setParams(e.target.value ? { q: e.target.value } : {}, { replace: true })} />
        <select aria-label="Topic" className="control w-auto" value={topic} onChange={(e) => setTopic(e.target.value)}><option value="">All topics</option>{[...new Set(query.data?.map((x) => x.topic).filter(Boolean))].sort().map((t) => <option key={t}>{t}</option>)}</select>
        <Button icon={Plus} className="sm:ml-auto" onClick={() => setEdit({})}>Add question</Button>
      </div>
      <QueryState query={query} empty={<Card><Empty icon={Library} title="Build your question library">Save technical and HR questions with your best answers, then revise before an interview.</Empty></Card>}>{(all) => {
        const rows = all.filter((x) => (!topic || x.topic === topic) && `${x.title} ${x.body} ${x.topic}`.toLowerCase().includes(q.toLowerCase()));
        return <div className="space-y-2">{rows.map((x) => (
          <details key={x.id} className="rounded-xl border border-line/70 bg-surface px-4"><summary className="flex min-h-12 items-center gap-3 py-2 font-medium"><span className="flex-1">{x.title}</span>{x.topic && <Badge>{x.topic}</Badge>}<Badge tone={{ new: 'neutral', practising: 'sun', confident: 'sage' }[x.confidence]}>{x.confidence[0].toUpperCase() + x.confidence.slice(1)}</Badge></summary>
            <p className="border-t border-line/60 py-3 text-sm whitespace-pre-wrap text-muted">{x.body || 'No answer written yet.'}</p><div className="flex justify-end gap-1 pb-2"><Button size="sm" variant="secondary" onClick={() => setEdit(x)}>Edit</Button><IconButton label="Delete question" icon={Trash2} onClick={() => remove.mutate(x.id)} /></div></details>
        ))}{!rows.length && <p className="text-sm text-muted">Nothing matches.</p>}</div>;
      }}</QueryState>
      {edit && <RecordDialog title={edit.id ? 'Edit question' : 'Add question'} path="/notes" record={edit.id ? edit : undefined} fields={QUESTION_FIELDS} transform={(v) => ({ ...v, kind: 'question' })} onClose={() => setEdit(null)} />}
    </>
  );
}
