// All money is stored as integer paise so sums never drift from floating-point rounding.
export const toPaise = (rupees: number) => Math.round(rupees * 100);

export const formatINR = (paise: number) =>
  `₹${(paise / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
