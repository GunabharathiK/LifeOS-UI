import { Shirt } from 'lucide-react';
import { lazyPage } from '../../shared/lib/lazy-page.js';

export default { name: 'wardrobe', path: '/outfits', label: 'Outfit Planner', icon: Shirt, Page: lazyPage(() => import('./pages/outfits-page.jsx'), 'OutfitsPage') };
