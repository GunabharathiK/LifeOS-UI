import { Route, Routes } from 'react-router-dom';
import { SectionNav } from '../../../shared/components/section-nav.jsx';
import { PageHeader } from '../../../shared/components/ui/index.jsx';
import { UploadLink } from '../../../shared/components/upload-link.jsx';
import { Recipes } from './recipes.jsx';
import { Week } from './week.jsx';
import { Grocery } from './grocery.jsx';

export function FoodPage() {
  return (
    <>
      <PageHeader title="Food & Cooking"><UploadLink as="recipe">Upload a recipe</UploadLink></PageHeader>
      <SectionNav label="Food" links={[['/food', 'Week'], ['/food/recipes', 'Recipes'], ['/food/grocery', 'Groceries']]} />
      <Routes><Route index element={<Week />} /><Route path="recipes" element={<Recipes />} /><Route path="grocery" element={<Grocery />} /></Routes>
    </>
  );
}
