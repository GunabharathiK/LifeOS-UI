import { useSearchParams } from 'react-router-dom';
import { useGet } from './query.js';

/** Dialog state kept in the address (?open=<id> or ?new=1), so the calendar, search and Back button can open a record. */
export function useOpenRecord(path) {
  const [params, setParams] = useSearchParams();
  const id = params.get('open');
  const isNew = params.has('new');
  const set = (patch) => setParams((p) => {
    const n = new URLSearchParams(p);
    n.delete('open'); n.delete('new');
    for (const [k, v] of Object.entries(patch)) n.set(k, v);
    return n;
  });
  const record = useGet(id ? `${path}/${id}` : null);
  return { id, isNew, record, open: (x) => set({ open: x }), create: () => set({ new: '1' }), close: () => set({}) };
}
