import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { mockApi, renderApp, testUser } from '../../test/render.jsx';
import { todayKey } from '../../shared/lib/dates.js';
import { HabitsPage, weeklyChart } from './pages/habits-page.jsx';

const today = todayKey(testUser.timezone);
describe('habits', () => {
  it('counts only completed days in the chart', () => {
    const d = (date, state) => ({ date, state });
    expect(weeklyChart([d('2031-01-06', 'done'), d('2031-01-07', 'skipped'), d('2031-01-08', 'missed'), d('2031-01-13', 'done')], '2031-01-14').map((w) => w.days)).toEqual([1, 1]);
  });
  it('adds one at a time towards a daily target', async () => {
    const habit = { id: 'h', name: 'Water', frequency: 'daily', target: 3, weekdays: [], startDate: today, archived: false, recent: [], today: { state: 'open', count: 1, due: true }, stats: { unit: 'day', streak: 0, best: 0, missed: 0, week: { percent: 0 }, month: { percent: 0 } } };
    const calls = mockApi({ 'GET /habits/overview': [habit], 'PUT /habits/h/log': habit });
    renderApp(<HabitsPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'One more Water' }));
    expect(calls.find((c) => c.key.startsWith('PUT')).body).toEqual({ date: today, count: 2 });
  });
});
