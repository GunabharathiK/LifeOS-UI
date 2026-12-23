import { Route, Routes } from 'react-router-dom';
import { SectionNav } from '../../../shared/components/section-nav.jsx';
import { PageHeader } from '../../../shared/components/ui/index.jsx';
import { UploadLink } from '../../../shared/components/upload-link.jsx';
import { Wardrobe } from './wardrobe.jsx';
import { Combinations } from './combinations.jsx';
import { WeekPlan } from './week-plan.jsx';

export function OutfitsPage() {
  return (
    <>
      <PageHeader title="Outfit Planner"><UploadLink as="outfit">Upload an outfit idea</UploadLink></PageHeader>
      <SectionNav label="Outfits" links={[['/outfits', 'Week'], ['/outfits/combinations', 'Outfits'], ['/outfits/wardrobe', 'Wardrobe']]} />
      <Routes><Route index element={<WeekPlan />} /><Route path="combinations" element={<Combinations />} /><Route path="wardrobe" element={<Wardrobe />} /></Routes>
    </>
  );
}
