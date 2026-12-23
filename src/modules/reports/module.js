import { BarChart3 } from 'lucide-react';
import { lazyPage } from '../../shared/lib/lazy-page.js';

export default { name: 'reports', path: '/reports', label: 'Reports & Insights', icon: BarChart3, Page: lazyPage(() => import('./pages/reports-page.jsx'), 'ReportsPage') };
