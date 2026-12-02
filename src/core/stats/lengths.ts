export type LengthHistogram = ReadonlyMap<number, number>;

export function n50(histogram: LengthHistogram): number {
  let total = 0;
  for (const [length, count] of histogram) total += length * count;
  if (total === 0) return 0;

  let running = 0;
  for (const [length, count] of [...histogram].sort(([a], [b]) => b - a)) {
    running += length * count;
    if (running * 2 >= total) return length;
  }
  return 0;
}

export function sortedHistogram(histogram: LengthHistogram): [number, number][] {
  return [...histogram].sort(([a], [b]) => a - b);
}
