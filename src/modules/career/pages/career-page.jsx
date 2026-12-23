import { Route, Routes } from 'react-router-dom';
import { SectionNav } from '../../../shared/components/section-nav.jsx';
import { PageHeader } from '../../../shared/components/ui/index.jsx';
import { UploadLink } from '../../../shared/components/upload-link.jsx';
import { Applications } from './applications.jsx';
import { EventList } from './events.jsx';
import { Questions } from './questions.jsx';

const NAV = [['/career', 'Applications'], ['/career/interviews', 'Interviews'], ['/career/assessments', 'Assessments'], ['/career/questions', 'Question library']];

export function CareerPage() {
  return (
    <>
      <PageHeader title="Career & Interviews"><UploadLink as="interview">Upload an invitation</UploadLink></PageHeader>
      <SectionNav label="Career" links={NAV} />
      <Routes><Route index element={<Applications />} /><Route path="interviews" element={<EventList key="i" kind="interviews" />} /><Route path="assessments" element={<EventList key="a" kind="assessments" />} /><Route path="questions" element={<Questions />} /></Routes>
    </>
  );
}
