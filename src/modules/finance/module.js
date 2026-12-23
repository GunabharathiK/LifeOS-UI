import { Wallet } from 'lucide-react';
import { lazyPage } from '../../shared/lib/lazy-page.js';

export default { name: 'finance', path: '/finance', label: 'Expense & Finance', icon: Wallet, tone: 'bg-[#a8873b]', schedules: true, bottom: true, shortLabel: 'Money', Page: lazyPage(() => import('./pages/finance-page.jsx'), 'FinancePage'), recordLink: (i) => `/finance/recurring?open=${i.recordId}` };
