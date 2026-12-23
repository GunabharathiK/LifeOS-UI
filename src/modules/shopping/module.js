import { ShoppingBag } from 'lucide-react';
import { lazyPage } from '../../shared/lib/lazy-page.js';

export default { name: 'shopping', path: '/shopping', label: 'Shopping & Essentials', icon: ShoppingBag, Page: lazyPage(() => import('./pages/shopping-page.jsx'), 'ShoppingPage') };
