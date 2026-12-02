const BASES = ['A', 'C', 'G', 'T'] as const;

export type Base = (typeof BASES)[number];

export interface Profile {
  counts: Record<Base, number[]>;
  consensus: string;
}

export function profileMatrix(sequences: readonly string[]): Profile {
  if (sequences.length < 2) throw new Error('Provide at least two sequences of the same length.');
  const length = sequences[0].length;
  const odd = sequences.findIndex((s) => s.length !== length);
  if (odd !== -1) {
    throw new Error(`All sequences must have the same length: the first has ${length} but number ${odd + 1} has ${sequences[odd].length}.`);
  }

  const counts: Record<Base, number[]> = { A: [], C: [], G: [], T: [] };
  let consensus = '';
  for (let i = 0; i < length; i++) {
    const column: Record<Base, number> = { A: 0, C: 0, G: 0, T: 0 };
    for (const sequence of sequences) {
      const base = sequence[i] === 'U' ? 'T' : sequence[i];
      if (base in column) column[base as Base]++;
    }
    let best: Base = 'A';
    for (const base of BASES) {
      counts[base].push(column[base]);
      if (column[base] > column[best]) best = base;
    }
    consensus += best;
  }
  return { counts, consensus };
}
