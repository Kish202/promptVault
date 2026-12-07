import { netBalances, pairwiseDebts, simplifyDebts } from './balances';
import { splitAmount } from './split';

const expense = (paidBy: string, amount: number, shares: Record<string, number>) => ({
  paidBy,
  amount,
  shares: Object.entries(shares).map(([user, a]) => ({ user, amount: a })),
});

describe('netBalances', () => {
  it('credits the payer and debits each participant', () => {
    const net = netBalances(['a', 'b', 'c'], [expense('a', 300, { a: 100, b: 100, c: 100 })], []);
    expect(net).toEqual({ a: 200, b: -100, c: -100 });
  });

  it('settlements move balances back toward zero', () => {
    const net = netBalances(['a', 'b'], [expense('a', 200, { a: 100, b: 100 })], [{ from: 'b', to: 'a', amount: 100 }]);
    expect(net).toEqual({ a: 0, b: 0 });
  });
});

describe('simplifyDebts', () => {
  it('collapses a chain of debts into a single payment', () => {
    // b owes a 100, c owes b 100  =>  c pays a directly
    const expenses = [expense('a', 100, { b: 100 }), expense('b', 100, { c: 100 })];
    const net = netBalances(['a', 'b', 'c'], expenses, []);
    expect(simplifyDebts(net)).toEqual([{ from: 'c', to: 'a', amount: 100 }]);
    expect(pairwiseDebts(expenses, [])).toHaveLength(2);
  });

  it('returns nothing when everyone is settled', () => {
    expect(simplifyDebts({ a: 0, b: 0 })).toEqual([]);
  });

  it('always reproduces every net balance and never needs more than n-1 payments', () => {
    const people = ['a', 'b', 'c', 'd', 'e', 'f'];
    for (let run = 0; run < 200; run++) {
      const expenses = Array.from({ length: 8 }, () => {
        const payer = people[Math.floor(Math.random() * people.length)];
        const participants = people.filter(() => Math.random() > 0.4);
        const total = 100 + Math.floor(Math.random() * 100000);
        const shares = splitAmount(total, 'equal', (participants.length ? participants : [payer]).map((user) => ({ user })));
        return { paidBy: payer, amount: total, shares };
      });
      const net = netBalances(people, expenses, []);
      const transfers = simplifyDebts(net);

      const replay: Record<string, number> = Object.fromEntries(people.map((p) => [p, 0]));
      for (const t of transfers) {
        replay[t.from] -= t.amount;
        replay[t.to] += t.amount;
      }
      expect(replay).toEqual(net);
      expect(transfers.length).toBeLessThanOrEqual(people.length - 1);
      expect(transfers.every((t) => t.amount > 0)).toBe(true);
    }
  });
});

describe('splitAmount', () => {
  it('spreads leftover paise so equal splits add up exactly', () => {
    const shares = splitAmount(1000, 'equal', [{ user: 'a' }, { user: 'b' }, { user: 'c' }]);
    expect(shares.map((s) => s.amount)).toEqual([334, 333, 333]);
  });

  it('keeps percentage splits exact with largest-remainder rounding', () => {
    const shares = splitAmount(1001, 'percent', [
      { user: 'a', value: 33.33 },
      { user: 'b', value: 33.33 },
      { user: 'c', value: 33.34 },
    ]);
    expect(shares.reduce((sum, s) => sum + s.amount, 0)).toBe(1001);
  });

  it('rejects exact shares that do not match the total', () => {
    expect(() => splitAmount(10000, 'exact', [{ user: 'a', value: 40 }, { user: 'b', value: 50 }])).toThrow(
      'Shares add up to ₹90 but the expense is ₹100',
    );
  });

  it('rejects percentages that do not add up to 100', () => {
    expect(() => splitAmount(10000, 'percent', [{ user: 'a', value: 50 }, { user: 'b', value: 40 }])).toThrow(
      'Percentages add up to 90% instead of 100%',
    );
  });
});
