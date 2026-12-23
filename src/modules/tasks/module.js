import { ListChecks } from 'lucide-react';
import { lazyPage } from '../../shared/lib/lazy-page.js';

export default { name: 'planner', path: '/planner', label: 'Daily Planner', icon: ListChecks, tone: 'bg-sage-500', bottom: true, shortLabel: 'Planner', Page: lazyPage(() => import('./pages/planner-page.jsx'), 'PlannerPage') };
