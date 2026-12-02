import { IUPAC_BASES } from '../tables/iupac';
import { reverseComplement } from '../sequence/strand';

export interface MotifHit {
  start: number;
  end: number;
  strand: '+' | '-';
  match: string;
}

export function iupacToRegex(pattern: string): RegExp {
  const parts = [...pattern.toUpperCase()].map((code) => {
    const bases = IUPAC_BASES[code];
    if (!bases) throw new Error(`"${code}" is not a nucleotide or IUPAC ambiguity code.`);
    return bases.length === 1 ? bases : `[${bases}]`;
  });
  if (parts.length === 0) throw new Error('Enter a motif to search for.');
  return new RegExp(`(?=(${parts.join('')}))`, 'g');
}

function scan(sequence: string, regex: RegExp): { index: number; match: string }[] {
  return [...sequence.matchAll(regex)].map((m) => ({ index: m.index, match: m[1] }));
}

export function findMotif(sequence: string, pattern: string, { bothStrands = false } = {}): MotifHit[] {
  const regex = iupacToRegex(pattern);
  const dna = sequence.toUpperCase().replaceAll('U', 'T');
  const hits: MotifHit[] = scan(dna, regex).map(({ index, match }) => ({
    start: index + 1,
    end: index + match.length,
    strand: '+',
    match,
  }));

  if (bothStrands) {
    for (const { index, match } of scan(reverseComplement(dna, 'dna'), regex)) {
      hits.push({ start: dna.length - index - match.length + 1, end: dna.length - index, strand: '-', match });
    }
  }
  return hits.sort((a, b) => a.start - b.start || (a.strand === '+' ? -1 : 1));
}
