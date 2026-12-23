import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { moduleLabel } from '../../shared/lib/module-registry.js';
import { useGet } from '../../shared/lib/query.js';
import { ErrorNote, Modal, SkeletonList } from '../../shared/components/ui/index.jsx';

const LABELS = { tasks: 'Tasks', notes: 'Question library', routines: 'Routines', documents: 'Documents' };
export function SearchDialog({ onClose }) {
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  const navigate = useNavigate();
  useEffect(() => { const t = setTimeout(() => setQ(text.trim()), 250); return () => clearTimeout(t); }, [text]);
  const results = useGet(q ? '/search' : null, { q });
  const go = (link) => { onClose(); navigate(link); };
  return (
    <Modal title="Search" onClose={onClose}>
      <input autoFocus type="search" aria-label="Search everything" placeholder="Search tasks, companies, recipes, transactions…" className="control" value={text} onChange={(e) => setText(e.target.value)} />
      <div className="mt-4 min-h-24" aria-live="polite">
        {!q && <p className="text-sm text-muted">Type to search every module.</p>}
        {q && results.isPending && <SkeletonList rows={3} />}
        {q && results.isError && <ErrorNote error={results.error} />}
        {q && results.data?.length === 0 && <p className="text-sm text-muted">Nothing matches “{q}”.</p>}
        {q && results.data?.map((g) => (
          <div key={g.module} className="mb-4">
            <h3 className="mb-1 text-sm font-semibold text-muted">{LABELS[g.module] ?? moduleLabel(g.module)}</h3>
            {g.results.map((r, i) => (
              <button key={i} type="button" onClick={() => go(r.link)} className="flex min-h-11 w-full items-center justify-between gap-3 rounded-lg px-2 text-left text-sm hover:bg-sand">
                <span className="truncate font-medium">{r.title}</span><span className="shrink-0 text-xs text-muted">{r.subtitle}</span>
              </button>
            ))}
          </div>
        ))}
      </div>
    </Modal>
  );
}
