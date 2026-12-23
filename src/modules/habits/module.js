import { Repeat2 } from 'lucide-react';
import { lazyPage } from '../../shared/lib/lazy-page.js';

export default { name: 'habits', path: '/habits', label: 'Habit Tracker', icon: Repeat2, tone: 'bg-[#4f9a94]', schedules: true, Page: lazyPage(() => import('./pages/habits-page.jsx'), 'HabitsPage') };
