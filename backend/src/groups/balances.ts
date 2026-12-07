export interface Transfer {
  from: string;
  to: string;
  amount: number;
}

export interface LedgerExpense {
  paidBy: string;
  amount: number;
  shares: { user: string; amount: number }[];
}

export interface LedgerSettlement {
  from: string;
  to: string;
  amount: number;
}

/** Positive = the group owes this person money, negative = this person owes the group. */
export function netBalances(
  memberIds: string[],
  expenses: LedgerExpense[],
  settlements: LedgerSettlement[],
): Record<string, number> {
  const net: Record<string, number> = Object.fromEntries(memberIds.map((id) => [id, 0]));
  const add = (id: string, value: number) => {
    net[id] = (net[id] ?? 0) + value;
  };
  for (const e of expenses) {
    add(e.paidBy, e.amount);
    for (const s of e.shares) add(s.user, -s.amount);
  }
  for (const s of settlements) {
    add(s.from, s.amount);
    add(s.to, -s.amount);
  }
  return net;
}

/**
 * Greedy debt simplification: repeatedly match the biggest debtor with the biggest creditor.
 * Produces at most (people - 1) transfers, and every transfer moves real money toward zero.
 */
export function simplifyDebts(net: Record<string, number>): Transfer[] {
  const creditors = Object.entries(net)
    .filter(([, v]) => v > 0)
    .map(([id, v]) => ({ id, left: v }));
  const debtors = Object.entries(net)
    .filter(([, v]) => v < 0)
    .map(([id, v]) => ({ id, left: -v }));

  const transfers: Transfer[] = [];
  while (creditors.length && debtors.length) {
    creditors.sort((a, b) => b.left - a.left);
    debtors.sort((a, b) => b.left - a.left);
    const creditor = creditors[0];
    const debtor = debtors[0];
    const amount = Math.min(creditor.left, debtor.left);

    transfers.push({ from: debtor.id, to: creditor.id, amount });
    creditor.left -= amount;
    debtor.left -= amount;
    if (creditor.left === 0) creditors.shift();
    if (debtor.left === 0) debtors.shift();
  }
  return transfers;
}

/** What people would have to pay if every expense were paid back directly to whoever paid it. */
export function pairwiseDebts(expenses: LedgerExpense[], settlements: LedgerSettlement[]): Transfer[] {
  const owed = new Map<string, number>();
  const add = (debtor: string, creditor: string, value: number) => {
    if (debtor === creditor) return;
    const [a, b] = debtor < creditor ? [debtor, creditor] : [creditor, debtor];
    const sign = debtor < creditor ? 1 : -1;
    owed.set(`${a}|${b}`, (owed.get(`${a}|${b}`) ?? 0) + sign * value);
  };

  for (const e of expenses) for (const s of e.shares) add(s.user, e.paidBy, s.amount);
  for (const s of settlements) add(s.to, s.from, s.amount);

  return [...owed.entries()]
    .filter(([, v]) => v !== 0)
    .map(([key, v]) => {
      const [a, b] = key.split('|');
      return v > 0 ? { from: a, to: b, amount: v } : { from: b, to: a, amount: -v };
    });
}
