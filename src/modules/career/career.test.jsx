import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { mockApi, renderApp } from '../../test/render.jsx';
import { CareerPage } from './pages/career-page.jsx';

const page = <Routes><Route path="/career/*" element={<CareerPage />} /></Routes>;
const app = { id: 'a1', company: 'Zenith', title: 'Developer', location: '', status: 'applied', followUpDate: null };
describe('career', () => {
  it('moves an application between board columns', async () => {
    const calls = mockApi({ 'GET /career/applications': [app], 'PATCH /career/applications/a1': { ...app, status: 'interview' } });
    renderApp(page, { route: '/career' });
    const column = await screen.findByRole('region', { name: 'Applied' });
    await userEvent.selectOptions(within(column).getByLabelText('Status of Zenith'), 'interview');
    await waitFor(() => expect(calls.find((c) => c.key.startsWith('PATCH')).body).toEqual({ status: 'interview' }));
  });
  it('fills an interview from the chosen application and validates times', async () => {
    const calls = mockApi({ 'GET /career/applications': [app], 'GET /career/interviews': [], 'POST /career/interviews': {} });
    renderApp(page, { route: '/career/interviews?new=1' });
    const d = within(await screen.findByRole('dialog'));
    await userEvent.selectOptions(d.getByLabelText('Job application'), 'a1');
    expect(d.getByLabelText(/^Company/)).toHaveValue('Zenith');
    await userEvent.type(d.getByLabelText(/^Date/), '2031-01-05');
    await userEvent.type(d.getByLabelText('Start'), '11:00');
    await userEvent.type(d.getByLabelText('End'), '10:00');
    await userEvent.click(d.getByRole('button', { name: 'Save' }));
    expect(await d.findByText('Must be after the start time')).toBeInTheDocument();
    await userEvent.clear(d.getByLabelText('End'));
    await userEvent.click(d.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(calls.find((c) => c.key.startsWith('POST'))?.body).toMatchObject({ applicationId: 'a1', company: 'Zenith', position: 'Developer', date: '2031-01-05', reminders: [1440, 60] }));
  });
});
