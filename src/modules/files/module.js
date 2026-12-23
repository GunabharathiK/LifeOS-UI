import { FolderOpen } from 'lucide-react';
import { lazyPage } from '../../shared/lib/lazy-page.js';

export default { name: 'files', path: '/files', label: 'My Files', icon: FolderOpen, tone: 'bg-[#6f7fa8]', Page: lazyPage(() => import('./pages/files-page.jsx'), 'FilesPage') };
