import { advanceDueDate, daysUntil, dueStatus, monthlyCost, occurrencesWithin } from './billing';

describe('advanceDueDate', () => {
  it('moves monthly bills to the same day next month', () => {
    expect(advanceDueDate(new Date(2026, 2, 15), 'monthly')).toEqual(new Date(2026, 3, 15));
  });

  it('clamps to the last day of shorter months', () => {
    expect(advanceDueDate(new Date(2026, 0, 31), 'monthly')).toEqual(new Date(2026, 1, 28));
    expect(advanceDueDate(new Date(2028, 0, 31), 'monthly')).toEqual(new Date(2028, 1, 29));
  });

  it('handles quarterly, yearly and weekly cycles', () => {
    expect(advanceDueDate(new Date(2026, 10, 30), 'quarterly')).toEqual(new Date(2027, 1, 28));
    expect(advanceDueDate(new Date(2028, 1, 29), 'yearly')).toEqual(new Date(2029, 1, 28));
    expect(advanceDueDate(new Date(2026, 11, 29), 'weekly')).toEqual(new Date(2027, 0, 5));
  });
});

describe('due dates', () => {
  const now = new Date(2026, 5, 10, 18, 30);

  it('counts calendar days regardless of time of day', () => {
    expect(daysUntil(new Date(2026, 5, 11, 1, 0), now)).toBe(1);
    expect(daysUntil(new Date(2026, 5, 10, 0, 0), now)).toBe(0);
    expect(daysUntil(new Date(2026, 5, 8), now)).toBe(-2);
  });

  it('classifies bills as overdue, due soon or upcoming', () => {
    expect(dueStatus(new Date(2026, 5, 9), now)).toBe('overdue');
    expect(dueStatus(new Date(2026, 5, 17), now)).toBe('due_soon');
    expect(dueStatus(new Date(2026, 5, 18), now)).toBe('upcoming');
  });

  it('lists repeat occurrences inside a window', () => {
    expect(occurrencesWithin(new Date(2026, 5, 12), 'weekly', 30, now)).toHaveLength(5);
    expect(occurrencesWithin(new Date(2026, 7, 1), 'monthly', 30, now)).toHaveLength(0);
  });
});

describe('monthlyCost', () => {
  it('normalises every cycle to a monthly amount', () => {
    expect(monthlyCost(120000, 'yearly')).toBe(10000);
    expect(monthlyCost(30000, 'quarterly')).toBe(10000);
    expect(monthlyCost(12000, 'weekly')).toBe(52000);
  });
});
