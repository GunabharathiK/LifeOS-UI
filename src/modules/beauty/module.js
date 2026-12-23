import { Sparkles } from 'lucide-react';
import { lazyPage } from '../../shared/lib/lazy-page.js';

export default { name: 'beauty', path: '/beauty', label: 'Beauty & Self Care', icon: Sparkles, tone: 'bg-[#c58a9b]', schedules: true, Page: lazyPage(() => import('./pages/beauty-page.jsx'), 'BeautyPage'), recordLink: (i) => `${i.sourceKey === 'expiry' ? '/beauty/products' : '/beauty'}?open=${i.recordId}` };
