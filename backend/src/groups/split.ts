import { BadRequestException } from '@nestjs/common';
import { formatINR } from '../common/money';
import { SplitType } from './schemas/expense.schema';

export interface ShareInput {
  user: string;
  value?: number;
}

export interface ComputedShare {
  user: string;
  amount: number;
  percent?: number;
}

/**
 * Turns a total (in paise) into per-person shares that always add up exactly to the total.
 * - equal:   value is ignored
 * - exact:   value is the person's share in rupees
 * - percent: value is the person's percentage
 */
export function splitAmount(total: number, splitType: SplitType, shares: ShareInput[]): ComputedShare[] {
  if (!shares.length) throw new BadRequestException('Pick at least one person to split with');

  if (splitType === 'equal') {
    const base = Math.floor(total / shares.length);
    let remainder = total - base * shares.length;
    return shares.map((s) => ({ user: s.user, amount: base + (remainder-- > 0 ? 1 : 0) }));
  }

  if (splitType === 'exact') {
    const result = shares.map((s) => ({ user: s.user, amount: Math.round((s.value ?? 0) * 100) }));
    const sum = result.reduce((acc, s) => acc + s.amount, 0);
    if (sum !== total) {
      throw new BadRequestException(`Shares add up to ${formatINR(sum)} but the expense is ${formatINR(total)}`);
    }
    return result;
  }

  const percentTotal = shares.reduce((acc, s) => acc + (s.value ?? 0), 0);
  if (Math.abs(percentTotal - 100) > 0.01) {
    throw new BadRequestException(`Percentages add up to ${percentTotal}% instead of 100%`);
  }
  // Largest-remainder rounding keeps the paise total exact.
  const raw = shares.map((s) => (total * (s.value ?? 0)) / 100);
  const result = shares.map((s, i) => ({ user: s.user, amount: Math.floor(raw[i]), percent: s.value ?? 0 }));
  let leftover = total - result.reduce((acc, s) => acc + s.amount, 0);
  const order = raw.map((r, i) => ({ i, frac: r - Math.floor(r) })).sort((a, b) => b.frac - a.frac);
  for (const { i } of order) {
    if (leftover-- <= 0) break;
    result[i].amount += 1;
  }
  return result;
}
