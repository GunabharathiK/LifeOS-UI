import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { ApiError } from '../../shared/lib/api.js';
import { mockApi, renderApp } from '../../test/render.jsx';
import { categoryOptions } from './data.js';
import { budgetTone } from './components/finance-parts.jsx';
import { Goals } from './pages/goals.jsx';
import { TransactionDialog } from './components/transaction-dialog.jsx';

const lists = { 'GET /finance/accounts': [{ id: 'a', name: 'Bank', status: 'active' }, { id: 'b', name: 'Cash', status: 'active' }], 'GET /categories': [{ id: 'f', kind: 'expense', name: 'Food', parentId: null }, { id: 's', kind: 'expense', name: 'Snacks', parentId: 'f' }, { id: 'i', kind: 'income', name: 'Salary', parentId: null }] };
describe('transaction form', () => {
  it('converts rupees to paise, sends one key, and confirms a possible duplicate', async () => {
    const calls = mockApi({ ...lists, 'POST /finance/transactions': (b) => { if (!b.allowDuplicate) throw new ApiError({ code: 'POSSIBLE_DUPLICATE', message: 'Looks the same', status: 409 }); return {}; } });
    renderApp(<TransactionDialog onClose={() => {}} />);
    await userEvent.type(await screen.findByLabelText(/^Amount/), '1,250.50');
    await userEvent.type(screen.getByLabelText(/What was it for/), 'Dinner');
    await userEvent.selectOptions(screen.getByLabelText(/^Category/), 'f');
    await userEvent.selectOptions(screen.getByLabelText(/Paid from/), 'a');
    await userEvent.click(screen.getByRole('button', { name: 'Add expense' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Add anyway' }));
    await waitFor(() => expect(calls.filter((c) => c.key.startsWith('POST'))).toHaveLength(2));
    const [x, y] = calls.filter((c) => c.key.startsWith('POST')).map((c) => c.body);
    expect(x).toMatchObject({ type: 'expense', amount: 125050, title: 'Dinner', categoryId: 'f', accountId: 'a' });
    expect(y.idempotencyKey).toBe(x.idempotencyKey);
  });
  it('refuses a transfer to the same account', async () => {
    mockApi(lists);
    renderApp(<TransactionDialog onClose={() => {}} />);
    await userEvent.click(await screen.findByRole('tab', { name: 'Transfer' }));
    await userEvent.type(screen.getByLabelText(/^Amount/), '10');
    await userEvent.selectOptions(screen.getByLabelText(/^From/), 'a');
    await userEvent.selectOptions(screen.getByLabelText(/^To/), 'a');
    await userEvent.click(screen.getByRole('button', { name: 'Add transfer' }));
    expect(await within(screen.getByRole('dialog')).findByText('Choose two different accounts')).toBeInTheDocument();
  });
  it('groups subcategories and colours budgets by use', () => {
    expect(categoryOptions(lists['GET /categories'], 'expense')).toEqual([['f', 'Food'], ['s', 'Food: Snacks']]);
    expect([50, 85, 100, 101].map((p) => budgetTone(p))).toEqual(['sage', 'sun', 'sun', 'rose']);
  });
});
describe('savings goals', () => {
  it('adds money to a goal', async () => {
    const goal = { id: 'g1', name: 'Trip', targetAmount: 100000, savedAmount: 0, targetDate: null, percent: 0, remaining: 100000, contributions: [] };
    const calls = mockApi({ 'GET /finance/goals': [goal], 'POST /finance/goals/g1/contributions': goal });
    renderApp(<Goals />);
    await userEvent.click(await screen.findByRole('button', { name: 'Add money' }));
    await userEvent.type(await screen.findByLabelText(/Amount/), '250');
    await userEvent.click(screen.getAllByRole('button', { name: 'Add money' }).at(-1));
    await waitFor(() => expect(calls.find((c) => c.key.startsWith('POST'))?.body).toMatchObject({ kind: 'add', amount: 25000 }));
  });
});
