import { Route, Routes } from 'react-router-dom';
import { Plus, SprayCan } from 'lucide-react';
import { RecordDialogs } from '../../../shared/components/record-page.jsx';
import { SectionNav } from '../../../shared/components/section-nav.jsx';
import { Badge, Button, Card, Empty, PageHeader, QueryState } from '../../../shared/components/ui/index.jsx';
import { UploadLink } from '../../../shared/components/upload-link.jsx';
import { cn } from '../../../shared/lib/cn.js';
import { diffDays, formatDate } from '../../../shared/lib/dates.js';
import { formatMoney } from '../../../shared/lib/money.js';
import { useGet } from '../../../shared/lib/query.js';
import { useOpenRecord } from '../../../shared/lib/use-open.js';
import { useToday } from '../../auth/index.js';
import { fileUrl, photoField } from '../../files/index.js';
import { RoutineCalendar, RoutineManager, beautyCategoryField } from '../../routines/index.js';

const FIELDS = [
  photoField('Product photo'), { name: 'name', label: 'Product name', required: true, half: true }, { name: 'brand', label: 'Brand', max: 100, half: true },
  beautyCategoryField, { name: 'price', label: 'Price', type: 'money', half: true },
  { name: 'purchaseDate', label: 'Bought on', type: 'date', half: true }, { name: 'expiryDate', label: 'Expires on', type: 'date', half: true, hint: "You'll be reminded a week before." },
  { name: 'usage', label: 'How to use', type: 'textarea', max: 2000 }, { name: 'notes', label: 'Notes', type: 'textarea' }, { name: 'finished', label: 'Finished', type: 'switch' },
];
function Products() {
  const today = useToday();
  const state = useOpenRecord('/beauty/products');
  const query = useGet('/beauty/products');
  const expiry = (p) => { if (!p.expiryDate || p.finished) return null; const d = diffDays(p.expiryDate, today); return d < 0 ? <Badge tone="rose">Expired</Badge> : d <= 30 ? <Badge tone="sun">Expires in {d} {d === 1 ? 'day' : 'days'}</Badge> : <span className="text-xs text-muted">Expires {formatDate(p.expiryDate)}</span>; };
  return (
    <>
      <div className="mb-4 flex justify-end"><Button icon={Plus} onClick={state.create}>Add product</Button></div>
      <QueryState query={query} empty={<Card><Empty icon={SprayCan} title="No products yet">Keep track of what you use, how to use it, and when it expires.</Empty></Card>}>{(rows) => (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{rows.map((p) => (
          <li key={p.id}><button type="button" onClick={() => state.open(p.id)} className={cn('flex w-full items-center gap-4 rounded-2xl border border-line/70 bg-surface p-3 text-left hover:border-sage-300', p.finished && 'opacity-60')}>
            <span className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-xl bg-sage-50">{p.photoId ? <img src={fileUrl(p.photoId)} alt="" loading="lazy" className="size-full object-cover" /> : <SprayCan className="size-6 text-sage-500" aria-hidden />}</span>
            <span className="min-w-0"><span className="block truncate font-medium">{p.name}</span><span className="block truncate text-sm text-muted">{[p.brand, p.category, p.price !== null && formatMoney(p.price)].filter(Boolean).join(', ')}</span>{p.finished ? <Badge>Finished</Badge> : expiry(p)}</span>
          </button></li>
        ))}</ul>
      )}</QueryState>
      <RecordDialogs state={state} path="/beauty/products" noun="product" fields={FIELDS} />
    </>
  );
}
export function BeautyPage() {
  return (
    <>
      <PageHeader title="Beauty & Self Care"><UploadLink as="skincare">Upload a product</UploadLink></PageHeader>
      <SectionNav label="Beauty" links={[['/beauty', 'Routines'], ['/beauty/products', 'Products']]} />
      <Routes>
        <Route index element={<div className="space-y-4"><RoutineCalendar module="beauty" /><RoutineManager module="beauty" starterText="Start with morning and night skincare, sunscreen reapplication, hair care and grooming." /></div>} />
        <Route path="products" element={<Products />} />
      </Routes>
    </>
  );
}
