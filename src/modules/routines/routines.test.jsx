import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mockApi, renderApp } from '../../test/render.jsx';
import { RoutineCalendar } from './components/routine-day.jsx';
import { groupDay, partsOf, timeUntil } from './day.js';

const today = '2031-01-15';
const item = (title, date, startTime, status = 'pending') => ({ id: `${title}:${date}:${startTime}`, taskId: `${title}${startTime}`, title, date, scheduledDate: date, startTime, endTime: null, status, kind: 'task', module: 'beauty', recordId: 'r', category: 'Personal', priority: 'medium', checklist: [], recurring: true });

describe('sorting a day by time', () => {
  it('splits today into next, pending, later and completed', () => {
    const g = groupDay([item('Wash', today, '07:00', 'completed'), item('Serum', today, '08:00'), item('Sunscreen', today, '14:00'), item('Mask', today, '21:00'), item('Oil', today, null), item('Trim', today, '09:00', 'skipped')], today, '12:30');
    expect(Object.fromEntries(Object.entries(g).map(([k, v]) => [k, [v].flat().filter(Boolean).map((t) => t.title)]))).toEqual({ next: ['Sunscreen'], late: ['Serum'], later: ['Mask', 'Oil'], completed: ['Wash'], skipped: ['Trim'] });
  });
  it('gives each part of a day a result, and never calls today missed', () => {
    const results = (list, now = '18:00') => partsOf(list, today, now).map((p) => p.letter + p.result);
    const past = '2031-01-14';
    expect(results([item('a', past, '07:00', 'completed'), item('b', past, '13:00'), item('c', past, '21:00', 'completed'), item('d', past, '22:00')])).toEqual(['Mdone', 'Amissed', 'Esome']);
    expect(results([item('a', today, '07:00'), item('b', today, '13:00', 'skipped'), item('c', today, '21:00')])).toEqual(['Msome', 'Askipped', 'Eopen']);
  });
  it('says how long is left', () => expect([timeUntil('14:00', '12:30'), timeUntil('14:00', '12:00'), timeUntil('12:05', '12:00'), timeUntil('12:00', '12:00')]).toEqual(['in 1 h 30 min', 'in 2 h', 'in 5 min', 'now']));
});
describe('routine calendar', () => {
  beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'], now: new Date('2031-01-15T07:00:00Z') }); }); // 12:30 in India
  afterEach(() => { vi.useRealTimers(); });
  it('opens a past day and shows what was not done', async () => {
    const all = [item('Wash', '2031-01-14', '07:00', 'completed'), item('Serum', '2031-01-14', '21:00'), item('Wash', today, '21:00')];
    mockApi({ 'GET /tasks': (_b, { from, to }) => all.filter((t) => t.date >= from && t.date <= to) });
    renderApp(<RoutineCalendar module="beauty" />);
    expect(within(await screen.findByRole('region', { name: 'Up next' })).getByText('in 8 h 30 min')).toBeInTheDocument();
    await userEvent.click(await screen.findByRole('button', { name: 'Tuesday 14 January. Morning: done, Evening: not done'.replace('Tuesday 14', 'Tuesday, 14') }));
    expect(within(await screen.findByRole('region', { name: 'Not done' })).getByText('Serum')).toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: 'Completed' })).getByText('Wash')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Back to today' }));
    expect(await screen.findByRole('region', { name: 'Up next' })).toBeInTheDocument();
  });
});
