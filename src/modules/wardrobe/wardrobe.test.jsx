import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { ApiError } from '../../shared/lib/api.js';
import { mockApi, renderApp, testUser } from '../../test/render.jsx';
import { todayKey } from '../../shared/lib/dates.js';
import { OutfitsPage } from './pages/outfits-page.jsx';

const today = todayKey(testUser.timezone);
const at = (path, el) => <Routes><Route path={`${path}/*`} element={el} /></Routes>;
describe('outfits', () => {
  it('asks before repeating an outfit too soon', async () => {
    const calls = mockApi({ 'GET /wardrobe/plans': [], 'GET /wardrobe/outfits': [{ id: 'o', name: 'Blue set', itemIds: [], occasion: 'work' }], 'GET /wardrobe/items': [], [`PUT /wardrobe/plans/${today}`]: (b) => { if (!b.allowRepeat) throw new ApiError({ code: 'OUTFIT_REPEAT', message: 'Also planned on Friday', status: 409 }); return {}; } });
    renderApp(at('/outfits', <OutfitsPage />), { route: '/outfits' });
    await userEvent.selectOptions(await screen.findByLabelText('Outfit for Today'), 'o');
    await userEvent.click(await screen.findByRole('button', { name: 'Use it anyway' }));
    await waitFor(() => expect(calls.filter((c) => c.key.startsWith('PUT')).at(-1).body).toEqual({ outfitId: 'o', allowRepeat: true }));
  });
});
