export function kmerCounts(sequence: string, k: number): [string, number][] {
  if (!Number.isInteger(k) || k < 1) throw new Error('k must be a whole number of at least 1.');
  const dna = sequence.toUpperCase().replaceAll('U', 'T');
  const counts = new Map<string, number>();
  for (let i = 0; i + k <= dna.length; i++) {
    const kmer = dna.slice(i, i + k);
    counts.set(kmer, (counts.get(kmer) ?? 0) + 1);
  }
  return [...counts].sort(([a, x], [b, y]) => y - x || (a < b ? -1 : a > b ? 1 : 0));
}
