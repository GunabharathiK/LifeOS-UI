import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { mockApi, renderApp } from '../../test/render.jsx';
import { FoodPage } from './pages/food-page.jsx';

const at = (path, el) => <Routes><Route path={`${path}/*`} element={el} /></Routes>;
describe('recipes', () => {
  it('saves ingredients with optional quantities', async () => {
    const calls = mockApi({ 'GET /food/recipes': [], 'POST /food/recipes': {} });
    renderApp(at('/food', <FoodPage />), { route: '/food/recipes?new=1' });
    const d = within(await screen.findByRole('dialog'));
    await userEvent.type(d.getByLabelText(/Recipe name/), 'Dal');
    await userEvent.click(d.getByRole('button', { name: 'Add ingredient' }));
    await userEvent.type(d.getByLabelText('Ingredient 1'), 'Lentils');
    await userEvent.type(d.getByLabelText('Quantity 1'), '0.5');
    await userEvent.type(d.getByLabelText('Unit 1'), 'kg');
    await userEvent.click(d.getByRole('button', { name: 'Add ingredient' }));
    await userEvent.type(d.getByLabelText('Ingredient 2'), 'Salt');
    await userEvent.click(d.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(calls.find((c) => c.key.startsWith('POST'))?.body.ingredients).toEqual([{ name: 'Lentils', quantity: 0.5, unit: 'kg' }, { name: 'Salt', quantity: null, unit: '' }]));
  });
});
