import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { mockApi, renderApp } from '../../test/render.jsx';
import { PlannerPage } from './pages/planner-page.jsx';
import { progressOf } from './data.js';

const item = (over) => ({ id: 't1:2031-01-06', taskId: 't1', date: '2031-01-06', scheduledDate: '2031-01-06', title: 'Walk', description: '', notes: '', category: 'Health', kind: 'task', priority: 'medium', status: 'pending', startTime: '08:00', endTime: null, reminders: [], checklist: [], recurring: true, recurrence: { freq: 'daily', interval: 1, weekdays: [], dates: [], until: null }, module: 'planner', recordId: null, ...over });
const base = { 'GET /tasks/overdue': [], 'GET /categories': [{ id: 'c', name: 'Personal' }, { id: 'h', name: 'Health' }] };

describe('planner', () => {
  it('validates, then creates a repeating task', async () => {
    const calls = mockApi({ ...base, 'GET /tasks': [], 'POST /tasks': {} });
    renderApp(<PlannerPage />, { route: '/?date=2031-01-06' });
    await userEvent.click((await screen.findAllByRole('button', { name: 'Add task' }))[0]);
    const dialog = within(await screen.findByRole('dialog'));
    await userEvent.click(dialog.getByRole('button', { name: 'Add task' }));
    expect(await dialog.findByText('Title is required')).toBeInTheDocument();
    await userEvent.type(dialog.getByLabelText(/Title/), 'Water plants');
    await userEvent.selectOptions(dialog.getByLabelText('Repeat'), 'weekly');
    await userEvent.click(dialog.getByRole('button', { name: 'Mon' }));
    await userEvent.click(dialog.getByRole('button', { name: 'Add task' }));
    await waitFor(() => expect(calls.find((c) => c.key === 'POST /tasks')?.body).toMatchObject({ title: 'Water plants', date: '2031-01-06', kind: 'task', recurrence: { freq: 'weekly', weekdays: [1] } }));
  });
  it('asks which occurrences a repeating edit applies to', async () => {
    const calls = mockApi({ ...base, 'GET /tasks': [item()], 'PATCH /tasks/t1': {} });
    renderApp(<PlannerPage />, { route: '/?date=2031-01-06' });
    await userEvent.click(await screen.findByRole('button', { name: 'Actions for Walk' }));
    await userEvent.click(await screen.findByText('Edit or reschedule'));
    await userEvent.type(await screen.findByLabelText(/Title/), ' fast');
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await userEvent.click(await screen.findByRole('button', { name: 'This and future ones' }));
    await waitFor(() => expect(calls.find((c) => c.key === 'PATCH /tasks/t1')).toMatchObject({ params: { scope: 'future', date: '2031-01-06' }, body: { title: 'Walk fast' } }));
  });
  it('marks a task done for its own date', async () => {
    const calls = mockApi({ ...base, 'GET /tasks': [item()], 'PUT /tasks/t1/status': {} });
    renderApp(<PlannerPage />, { route: '/?date=2031-01-06' });
    await userEvent.click(await screen.findByRole('checkbox', { name: /Mark Walk/ }));
    expect(calls.find((c) => c.key.startsWith('PUT')).body).toEqual({ date: '2031-01-06', status: 'completed' });
  });
  it('does not count events or skipped tasks as done', () =>
    expect(progressOf([item({ status: 'completed' }), item({ status: 'skipped' }), item({ kind: 'event', status: 'completed' })])).toEqual({ total: 2, done: 1, percent: 50 }));
});
