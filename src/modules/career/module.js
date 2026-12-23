import { Briefcase } from 'lucide-react';
import { lazyPage } from '../../shared/lib/lazy-page.js';

export default { name: 'career', path: '/career', label: 'Career & Interviews', icon: Briefcase, tone: 'bg-[#5b7fa6]', schedules: true, Page: lazyPage(() => import('./pages/career-page.jsx'), 'CareerPage'),
    recordLink: (i) => (i.sourceKey === 'followup' ? `/career?open=${i.recordId}` : `/career/${i.sourceKey === 'interview' ? 'interviews' : 'assessments'}?open=${i.recordId}`) };
