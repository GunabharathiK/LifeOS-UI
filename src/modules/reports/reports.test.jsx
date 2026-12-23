import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { mockApi, renderApp } from '../../test/render.jsx';
import { ReportsPage } from './pages/reports-page.jsx';

describe('reports', () => {
  it('shows real figures, and says so when there are none', async () => {
    const none = { total: 0, completed: 0, skipped: 0, percent: null, daily: [], weekly: [], monthly: [], categories: [] };
    mockApi({ 'GET /reports': { tasks: { ...none, total: 4, completed: 3, percent: 75, daily: [{ date: '2026-01-01', completed: 3, total: 4 }], categories: [{ name: 'Work', total: 4, completed: 3, percent: 75 }] }, habits: [], career: { applications: { total: 0, byStatus: {} }, interviews: { total: 2, byResult: { passed: 1, rejected: 1 } }, assessments: { total: 0 } }, food: { meals: 0 } } });
    renderApp(<ReportsPage />);
    expect((await screen.findAllByText('75%')).length).toBeGreaterThan(0); expect(screen.getAllByText('3 of 4').length).toBeGreaterThan(0);
    expect(screen.getByRole('link', { name: 'Export CSV' })).toHaveAttribute('href', expect.stringMatching(/^\/api\/reports\/export\/tasks\?from=/));
    await userEvent.click(screen.getByRole('tab', { name: 'Career' })); expect(await screen.findByText('1 of 2 decided')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('tab', { name: 'Habits' })); expect(await screen.findByText('Nothing in this period')).toBeInTheDocument();
  });
});
