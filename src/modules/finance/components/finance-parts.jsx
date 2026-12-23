import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { IconButton } from '../../../shared/components/ui/index.jsx';
import { cn } from '../../../shared/lib/cn.js';
import { addMonths, formatMonth, relativeDay } from '../../../shared/lib/dates.js';
import { formatMoney } from '../../../shared/lib/money.js';
import { useToday } from '../../auth/index.js';
import { useFinanceLists } from '../data.js';

const ICONS = { income: ArrowDownLeft, expense: ArrowUpRight, transfer: ArrowLeftRight };

export const MonthNav = ({ month, onChange }) => <div className="flex items-center"><IconButton label="Previous month" icon={ChevronLeft} onClick={() => onChange(addMonths(month, -1))} /><span className="min-w-32 text-center font-semibold">{formatMonth(month)}</span><IconButton label="Next month" icon={ChevronRight} onClick={() => onChange(addMonths(month, 1))} /></div>;

export const budgetTone = (percent, warn = 80) => (percent > 100 ? 'rose' : percent >= warn ? 'sun' : 'sage');

export function TransactionRows({ items, onOpen }) {
  const { accounts, categories } = useFinanceLists();
  const today = useToday();
  const name = (list, id) => list.find((x) => x.id === id)?.name;
  return (
    <ul className="divide-y divide-line/60">{items.map((t) => { const Icon = ICONS[t.type]; return (
      <li key={t.id}><button type="button" onClick={() => onOpen(t)} className="flex min-h-14 w-full items-center gap-3 py-2 text-left">
        <span className={cn('grid size-9 shrink-0 place-items-center rounded-full', t.type === 'income' ? 'bg-sage-100 text-sage-700' : 'bg-sand text-muted')}><Icon className="size-4" aria-hidden /></span>
        <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{t.title}</span><span className="block truncate text-sm text-muted">{[relativeDay(t.date, today), t.type === 'transfer' ? `${name(accounts, t.accountId) ?? ''} to ${name(accounts, t.toAccountId) ?? ''}` : name(categories, t.categoryId), t.type !== 'transfer' && name(accounts, t.accountId)].filter(Boolean).join(', ')}</span></span>
        <span className={cn('shrink-0 text-sm font-semibold tabular-nums', t.type === 'income' && 'text-sage-600')}>{t.type === 'income' ? '+' : t.type === 'expense' ? '−' : ''}{formatMoney(t.amount)}</span>
      </button></li>
    ); })}</ul>
  );
}

export function Stat({ label, value, note }) { return <div className="min-w-0"><dt className="text-sm text-muted">{label}</dt><dd className="truncate text-xl font-semibold tabular-nums">{value}</dd>{note && <dd className="text-sm text-muted">{note}</dd>}</div>; }
