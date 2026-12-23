import { CookingPot } from 'lucide-react';
import { lazyPage } from '../../shared/lib/lazy-page.js';

export default { name: 'food', path: '/food', label: 'Food & Cooking', icon: CookingPot, tone: 'bg-[#cf8a4a]', schedules: true, Page: lazyPage(() => import('./pages/food-page.jsx'), 'FoodPage') };
