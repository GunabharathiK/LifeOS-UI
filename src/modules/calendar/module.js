import { CalendarDays } from 'lucide-react';
import { lazyPage } from '../../shared/lib/lazy-page.js';

export default { name: 'calendar', path: '/calendar', label: 'Calendar', icon: CalendarDays, bottom: true, Page: lazyPage(() => import('./pages/calendar-page.jsx'), 'CalendarPage') };
