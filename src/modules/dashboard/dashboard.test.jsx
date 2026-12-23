import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { mockApi, renderApp } from '../../test/render.jsx';
import { DashboardPage, greeting } from './pages/dashboard-page.jsx';

const task = (over) => ({ id: 'a', taskId: 'a', date: '2026-01-01', scheduledDate: '2026-01-01', title: 'Task', category: 'Work', kind: 'task', status: 'pending', startTime: null, endTime: null, checklist: [], module: 'planner', ...over });
const empty = { today: '2026-01-01', tasks: [], now: null, next: null, overdue: [], tomorrow: [], progress: { total: 0, completed: 0, percent: 0 } };
describe('dashboard', () => {
  it('guides a new user instead of showing made-up numbers', async () => {
    mockApi({ 'GET /dashboard': empty });
    renderApp(<DashboardPage />);
    expect(await screen.findByText('Nothing needs you')).toBeInTheDocument();
    expect(screen.getByText(/Your day is empty/)).toBeInTheDocument();
    expect(screen.queryByText(/%/)).toBeNull();
  });
  it('shows what to do now, what is next, and progress', async () => {
    const now = task({ title: 'Write report', startTime: '09:00' });
    const calls = mockApi({ 'GET /dashboard': { ...empty, tasks: [now], now, next: task({ id: 'b', title: 'Lunch', startTime: '13:00' }), progress: { total: 4, completed: 1, percent: 25 } }, 'PUT /tasks/a/status': {} });
    renderApp(<DashboardPage />);
    expect(await screen.findByText('Do this now')).toBeInTheDocument();
    expect(screen.getByText('Lunch')).toBeInTheDocument();
    expect(screen.getByText('1 of 4 done, 25%')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Mark done' }));
    await waitFor(() => expect(calls.at(-2).key === 'PUT /tasks/a/status' || calls.at(-1).key === 'PUT /tasks/a/status').toBe(true));
  });
  it('greets by time of day', () => expect(['04:00', '08:00', '13:00', '19:00'].map(greeting)).toEqual(['Still up', 'Good morning', 'Good afternoon', 'Good evening']));
});
