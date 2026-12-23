import { Moon } from 'lucide-react';
import { lazyPage } from '../../shared/lib/lazy-page.js';

export default { name: 'night', path: '/night-routine', label: 'Night Routine', icon: Moon, tone: 'bg-[#6a6793]', schedules: true, Page: lazyPage(() => import('./pages/night-page.jsx'), 'NightPage') };
