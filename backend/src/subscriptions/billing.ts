import { BillingCycle } from './subscription.schema';

const DAY_MS = 24 * 60 * 60 * 1000;

export const MONTHLY_FACTOR: Record<BillingCycle, number> = {
  weekly: 52 / 12,
  monthly: 1,
  quarterly: 1 / 3,
  yearly: 1 / 12,
};

const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());

/** Adds months without overflowing, so Jan 31 + 1 month lands on the last day of February. */
function addMonths(date: Date, months: number) {
  const result = new Date(date);
  const day = result.getDate();
  result.setDate(1);
  result.setMonth(result.getMonth() + months);
  const lastDay = new Date(result.getFullYear(), result.getMonth() + 1, 0).getDate();
  result.setDate(Math.min(day, lastDay));
  return result;
}

export function advanceDueDate(date: Date, cycle: BillingCycle): Date {
  switch (cycle) {
    case 'weekly':
      return new Date(date.getTime() + 7 * DAY_MS);
    case 'monthly':
      return addMonths(date, 1);
    case 'quarterly':
      return addMonths(date, 3);
    case 'yearly':
      return addMonths(date, 12);
  }
}

export function daysUntil(date: Date, now = new Date()) {
  return Math.round((startOfDay(date).getTime() - startOfDay(now).getTime()) / DAY_MS);
}

export type DueStatus = 'overdue' | 'due_soon' | 'upcoming';

export function dueStatus(date: Date, now = new Date()): DueStatus {
  const days = daysUntil(date, now);
  if (days < 0) return 'overdue';
  if (days <= 7) return 'due_soon';
  return 'upcoming';
}

export const monthlyCost = (amount: number, cycle: BillingCycle) => Math.round(amount * MONTHLY_FACTOR[cycle]);

/** Every due date that falls inside the next `days` days, including repeats for weekly bills. */
export function occurrencesWithin(nextDueDate: Date, cycle: BillingCycle, days: number, now = new Date()) {
  const end = startOfDay(now).getTime() + days * DAY_MS;
  const dates: Date[] = [];
  let current = new Date(nextDueDate);
  while (current.getTime() <= end && dates.length < 60) {
    dates.push(current);
    current = advanceDueDate(current, cycle);
  }
  return dates;
}
