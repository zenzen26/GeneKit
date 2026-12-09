/** Neumaier-compensated sum, step for step as Python 3.12+'s built-in sum() of floats, so totals match Biopython exactly. */
export function compensatedSum(values: Iterable<number>): number {
  let total = 0;
  let compensation = 0;
  for (const x of values) {
    const t = total + x;
    compensation += Math.abs(total) >= Math.abs(x) ? total - t + x : x - t + total;
    total = t;
  }
  return compensation && Number.isFinite(compensation) ? total + compensation : total;
}
