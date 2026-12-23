import { ScanText } from 'lucide-react';
import { lazyPage } from '../../shared/lib/lazy-page.js';

export default { name: 'documents', path: '/upload', label: 'Smart Upload', icon: ScanText, tone: 'bg-sun', Page: lazyPage(() => import('./pages/upload-page.jsx'), 'UploadPage') };
