export function baseCounts(sequence: string): Map<string, number> {
  const counts = new Map<string, number>();
  for (const char of sequence) counts.set(char, (counts.get(char) ?? 0) + 1);
  return new Map([...counts].sort(([a], [b]) => a.localeCompare(b)));
}

export function gcContent(sequence: string): number {
  if (!sequence) return 0;
  let gc = 0;
  for (const char of sequence) if (char === 'G' || char === 'C') gc++;
  return gc / sequence.length;
}
