import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { mockApi, renderApp } from '../../test/render.jsx';
import { ShoppingPage } from './pages/shopping-page.jsx';

const item = { id: 's1', name: 'Rice', list: 'grocery', quantity: 5, unit: 'kg', url: '', notes: '', estimatedPrice: 40000, actualPrice: null, status: 'needed', purchaseDate: null, transactionId: null };
const lists = { 'GET /finance/accounts': [{ id: 'a1', name: 'Bank', status: 'active' }], 'GET /categories': [{ id: 'c1', kind: 'expense', key: 'groceries', name: 'Groceries', parentId: null }] };
const buy = async () => { await userEvent.click(await screen.findByRole('checkbox', { name: 'Rice, bought' })); return screen.findByRole('switch', { name: /expense/ }); };
describe('shopping', () => {
  it('marks an item as bought without touching expenses', async () => {
    const calls = mockApi({ ...lists, 'GET /shopping': [item], 'POST /shopping/s1/purchase': item }); renderApp(<ShoppingPage />);
    expect(await buy()).not.toBeChecked();
    await userEvent.click(screen.getByRole('button', { name: 'Mark as bought' }));
    await waitFor(() => expect(calls.find((c) => c.key.startsWith('POST')).body).toEqual({ actualPrice: 40000, purchaseDate: expect.any(String) }));
  });
  it('records an expense only when asked', async () => {
    const calls = mockApi({ ...lists, 'GET /shopping': [item], 'POST /shopping/s1/purchase': item }); renderApp(<ShoppingPage />);
    await userEvent.click(await buy()); await userEvent.click(screen.getByRole('button', { name: 'Mark as bought' }));
    await waitFor(() => expect(calls.find((c) => c.key.startsWith('POST')).body.expense).toMatchObject({ accountId: 'a1', categoryId: 'c1', allowDuplicate: false }));
  });
});
