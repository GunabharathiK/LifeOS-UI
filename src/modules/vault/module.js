import { Vault } from 'lucide-react';
import { lazyPage } from '../../shared/lib/lazy-page.js';

export default { name: 'vault', path: '/vault', label: 'Password & Secrets Vault', icon: Vault, tone: 'bg-sage-700', Page: lazyPage(() => import('./pages/vault-page.jsx'), 'VaultPage') };
