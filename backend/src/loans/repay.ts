/** Remaining after a repayment, in paise. Throws a plain Error the service turns into a 400. */
export function applyRepayment(remaining: number, amount: number) {
  if (!Number.isInteger(amount) || amount <= 0) {
    throw new Error('Repayment must be more than zero');
  }
  if (amount > remaining) {
    throw new Error('That is more than what is still outstanding');
  }
  const next = remaining - amount;
  return { remaining: next, settled: next === 0 };
}
