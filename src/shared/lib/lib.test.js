import { describe, expect, it } from 'vitest';
import { formatMoney, toInput, toMinor } from './money.js';
import { describeRecurrence, formatTime, monthEnd, monthGrid, startOfWeek, todayKey } from './dates.js';
import { createResolver } from '../components/form/fields.js';

describe('money', () => {
  it('converts typed amounts without floating-point drift', () => {
    expect([toMinor('1,250'), toMinor('99.5'), toMinor('0.07'), toMinor('₹ 19.99')]).toEqual([125000, 9950, 7, 1999]);
    expect([toMinor('1.234'), toMinor('abc'), toMinor('-5')].every(Number.isNaN)).toBe(true);
    expect([toInput(9950), toInput(125000), toInput(null)]).toEqual(['99.50', '1250', '']);
    expect(formatMoney(12345678)).toBe('₹1,23,456.78');
  });
});
describe('dates', () => {
  it('formats and calculates', () => {
    expect([formatTime('00:05'), formatTime('12:00'), formatTime('18:30')]).toEqual(['12:05 am', '12:00 pm', '6:30 pm']);
    expect(monthEnd('2028-02')).toBe('2028-02-29');
    expect(monthGrid('2026-03')[0]).toBe(startOfWeek('2026-03-01'));
    expect(todayKey('Asia/Kolkata', new Date('2026-01-01T19:00:00Z'))).toBe('2026-01-02');
    expect(describeRecurrence({ freq: 'weekly', interval: 2, weekdays: [1, 5] })).toBe('Every 2 weeks on Mon, Fri');
  });
});
describe('form validation', () => {
  const run = createResolver([{ name: 'title', label: 'Title', required: true }, { name: 'amount', label: 'Amount', type: 'money', required: true }, { name: 'link', label: 'Link', type: 'url' }, { name: 'due', label: 'Due', type: 'date' }]);
  it('reports each invalid field', () => {
    expect(Object.keys(run({ title: ' ', amount: '1.999', link: 'javascript:alert(1)', due: '' }).errors)).toEqual(['title', 'amount', 'link']);
    expect(run({ title: 'x', amount: '0', link: '', due: '' }).errors.amount.message).toMatch(/more than zero/);
  });
  it('returns converted values', () => expect(run({ title: ' Rent ', amount: '1,200.50', link: '', due: '' }).values).toEqual({ title: 'Rent', amount: 120050, link: '', due: null }));
});
