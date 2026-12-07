import { applyRepayment } from './repay';

describe('applyRepayment', () => {
  it('reduces the remaining amount', () => {
    expect(applyRepayment(500_00, 200_00)).toEqual({ remaining: 300_00, settled: false });
  });

  it('marks the loan settled when the last rupee is paid', () => {
    expect(applyRepayment(150_00, 150_00)).toEqual({ remaining: 0, settled: true });
  });

  it('rejects a repayment larger than what is left', () => {
    expect(() => applyRepayment(100_00, 100_01)).toThrow(/outstanding/);
  });

  it('rejects zero or negative amounts', () => {
    expect(() => applyRepayment(100_00, 0)).toThrow(/more than zero/);
    expect(() => applyRepayment(100_00, -50)).toThrow(/more than zero/);
  });
});
