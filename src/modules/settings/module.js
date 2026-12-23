import { lazyPage } from '../../shared/lib/lazy-page.js';

/** Opened from the bottom of the sidebar, so it is not in the main menu. */
export default { name: 'settings', path: '/settings', label: 'Settings', Page: lazyPage(() => import('./pages/settings-page.jsx'), 'SettingsPage') };
