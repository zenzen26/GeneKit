/**
 * Fisher's exact test for a 2×2 table [[a, b], [c, d]], two-sided, as scipy.stats.fisher_exact does it: the sum of
 * the probabilities of every table with the same margins that is no more likely than the one observed (with SciPy's
 * relative tolerance, so tables of equal probability are counted despite rounding).
 */
export function fisherExact(a: number, b: number, c: number, d: number): number {
  for (const value of [a, b, c, d]) {
    if (!Number.isInteger(value) || value < 0) throw new Error('Fisher’s exact test needs whole, non-negative counts.');
  }
  const row1 = a + b;
  const col1 = a + c;
  const total = a + b + c + d;
  if (row1 === 0 || col1 === 0 || row1 === total || col1 === total) return 1;

  const logFactorial = new Float64Array(total + 1);
  for (let i = 2; i <= total; i++) logFactorial[i] = logFactorial[i - 1] + Math.log(i);
  const logChoose = (n: number, k: number) => logFactorial[n] - logFactorial[k] - logFactorial[n - k];
  // Hypergeometric probability that the top-left cell is x, given the margins.
  const logP = (x: number) => logChoose(col1, x) + logChoose(total - col1, row1 - x) - logChoose(total, row1);

  const low = Math.max(0, row1 + col1 - total);
  const high = Math.min(row1, col1);
  const observed = logP(a);
  const tolerance = 1 + 1e-7;
  let p = 0;
  for (let x = low; x <= high; x++) {
    const lp = logP(x);
    if (lp <= observed + Math.log(tolerance)) p += Math.exp(lp);
  }
  return Math.min(1, p);
}
