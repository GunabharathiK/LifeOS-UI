import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { ApiError } from '../../shared/lib/api.js';
import { mockApi, renderApp } from '../../test/render.jsx';
import { UploadPage } from './pages/upload-page.jsx';

const types = { ai: false, maxMb: 15, types: [
  { key: 'receipt', label: 'Bill or receipt', destination: 'Expense & Finance', fields: [{ name: 'amount', label: 'Amount', type: 'money', required: true }, { name: 'title', label: 'What was it for?', type: 'text', required: true }, { name: 'accountId', label: 'Account', type: 'account', required: true }] },
  { key: 'todo', label: 'To-do list', destination: 'Daily Planner', fields: [{ name: 'items', label: 'Tasks', type: 'lines' }] }, { key: 'other', label: 'Something else', destination: 'Kept', fields: [] }] };
const doc = { id: 'd1', originalName: 'bill.png', mimeType: 'image/png', status: 'review', createdAt: '2026-12-23T05:00:00Z', savedTo: null, error: null };
const detail = { document: doc, duplicates: [], extraction: { type: 'receipt', typeConfidence: 0.9, text: 'TOTAL 631.05', engine: 'ocr', scanConfidence: 0.91, fields: { amount: { value: 63105, confidence: 0.92 }, title: { value: 'FRESH MART', confidence: 0.4 } } } };
const base = { 'GET /documents/types': types, 'GET /finance/accounts': [{ id: 'a1', name: 'Bank', status: 'active' }], 'GET /categories': [], 'GET /career/applications': [], 'GET /documents/d1': detail };
const show = (routes, route = '/upload/d1') => { const calls = mockApi({ ...base, ...routes }); renderApp(<Routes><Route path="/upload/*" element={<UploadPage />} /></Routes>, { route }); return calls; };

describe('smart upload', () => {
  it('shows what was read with its confidence, and saves only the confirmed values', async () => {
    const calls = show({ 'POST /documents/d1/save': {} });
    expect(await screen.findByLabelText(/^Amount/)).toHaveValue('631.05');
    expect(screen.getByText('92% sure')).toBeInTheDocument(); expect(screen.getByText('Please check, 40% sure')).toBeInTheDocument(); expect(screen.getByText('Expense & Finance')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Confirm and save' }));
    expect(await screen.findByText('Account is required')).toBeInTheDocument(); expect(calls.some((c) => c.key.startsWith('POST'))).toBe(false);
    await userEvent.clear(screen.getByLabelText(/^Amount/)); await userEvent.type(screen.getByLabelText(/^Amount/), '600');
    await userEvent.selectOptions(screen.getByLabelText(/^Account/), 'Bank'); await userEvent.click(screen.getByRole('button', { name: 'Confirm and save' }));
    await waitFor(() => expect(calls.find((c) => c.key.startsWith('POST'))?.body).toEqual({ type: 'receipt', values: { amount: 60000, title: 'FRESH MART', accountId: 'a1' }, allowDuplicate: false }));
  });
  it('asks before saving a possible duplicate, and can change the category', async () => {
    const calls = show({ 'GET /documents/d1/as/todo': { type: 'todo', fields: { items: { value: ['Buy milk'], confidence: 0.8 } } }, 'POST /documents/d1/save': (b) => { if (!b.allowDuplicate) throw new ApiError({ status: 409, code: 'POSSIBLE_DUPLICATE', message: 'Already there. Save it again anyway?' }); return {}; } });
    await userEvent.selectOptions(await screen.findByLabelText(/What is this/), 'To-do list');
    expect(await screen.findByDisplayValue('Buy milk')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Confirm and save' })); await userEvent.click(await screen.findByRole('button', { name: 'Save anyway' }));
    await waitFor(() => expect(calls.filter((c) => c.key.startsWith('POST')).at(-1).body).toEqual({ type: 'todo', values: { items: ['Buy milk'] }, allowDuplicate: true }));
  });
  it('lists history with statuses, and explains rejected files', async () => {
    show({ 'GET /documents': [doc, { ...doc, id: 'd2', status: 'organized', savedTo: { type: 'todo', label: '2 tasks', recordId: 'x' } }, { ...doc, id: 'd3', status: 'failed' }], 'POST /documents': () => { throw new ApiError({ status: 400, message: 'notes.png is not a JPG, PNG, WEBP or PDF file' }); } }, '/upload');
    expect(await screen.findByText('2 tasks')).toBeInTheDocument(); for (const s of ['Waiting for you', 'Saved', 'Failed']) expect(screen.getAllByText(s).length).toBeGreaterThan(0);
    await userEvent.upload(screen.getByLabelText('Choose documents'), new File(['x'], 'notes.png', { type: 'image/png' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('notes.png is not');
  });
});
