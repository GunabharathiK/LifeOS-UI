import { LayoutDashboard } from 'lucide-react';
import { lazyPage } from '../../shared/lib/lazy-page.js';

export default { name: 'dashboard', path: '/', label: 'Dashboard', icon: LayoutDashboard, bottom: true, shortLabel: 'Today', Page: lazyPage(() => import('./pages/dashboard-page.jsx'), 'DashboardPage') };
