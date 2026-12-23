import { useState } from 'react';
import { addMonths, monthEnd, monthOf } from '../../../shared/lib/dates.js';
import { useToday } from '../../auth/index.js';
import { FinanceReport } from '../components/finance-report.jsx';

export function Reports() {
  const today = useToday();
  const [range, setRange] = useState({ from: `${addMonths(monthOf(today), -5)}-01`, to: monthEnd(monthOf(today)) });
  const set = (k) => (e) => e.target.value && setRange((r) => { const n = { ...r, [k]: e.target.value }; return n.from <= n.to ? n : { from: e.target.value, to: e.target.value }; });
  return <><div className="mb-4 flex flex-wrap items-center gap-2"><input type="date" aria-label="From date" className="control w-auto" value={range.from} onChange={set('from')} /><span className="text-muted">to</span><input type="date" aria-label="To date" className="control w-auto" value={range.to} onChange={set('to')} /></div><FinanceReport {...range} /></>;
}
