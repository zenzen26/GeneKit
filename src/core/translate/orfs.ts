import { reverseComplement } from '../sequence/strand';
import { GENETIC_CODES, type GeneticCodeKey } from '../tables/codons';

export interface Orf {
  strand: '+' | '-';
  frame: 1 | 2 | 3;
  start: number;
  end: number;
  protein: string;
  hasStop: boolean;
}

export interface OrfOptions {
  code?: GeneticCodeKey;
  minLength?: number;
  alternativeStarts?: boolean;
}

function scanStrand(
  strandSequence: string,
  frameOffset: number,
  starts: ReadonlySet<string>,
  codons: Readonly<Record<string, string>>,
): { from: number; to: number; protein: string; hasStop: boolean }[] {
  const orfs: { from: number; to: number; protein: string; hasStop: boolean }[] = [];
  let begin = -1;
  let protein = '';
  const codonCount = Math.floor((strandSequence.length - frameOffset) / 3);

  for (let i = 0; i < codonCount; i++) {
    const at = frameOffset + 3 * i;
    const codon = strandSequence.slice(at, at + 3);
    const aminoAcid = codons[codon] ?? 'X';
    if (begin < 0) {
      if (!starts.has(codon)) continue;
      begin = at;
      protein = 'M';
    } else if (aminoAcid === '*') {
      orfs.push({ from: begin, to: at + 3, protein, hasStop: true });
      begin = -1;
    } else {
      protein += aminoAcid;
    }
  }
  if (begin >= 0) orfs.push({ from: begin, to: frameOffset + 3 * codonCount, protein, hasStop: false });
  return orfs;
}

export function findOrfs(sequence: string, { code = 'standard', minLength = 30, alternativeStarts = false }: OrfOptions = {}): Orf[] {
  const table = GENETIC_CODES[code];
  const starts = new Set(alternativeStarts ? table.starts : ['ATG']);
  const dna = sequence.toUpperCase().replaceAll('U', 'T');
  const length = dna.length;
  const reverse = reverseComplement(dna, 'dna');
  const orfs: Orf[] = [];

  for (const [strand, strandSequence] of [['+', dna], ['-', reverse]] as const) {
    for (const offset of [0, 1, 2] as const) {
      for (const { from, to, protein, hasStop } of scanStrand(strandSequence, offset, starts, table.codons)) {
        if (protein.length < minLength) continue;
        orfs.push({
          strand,
          frame: (offset + 1) as 1 | 2 | 3,
          start: strand === '+' ? from + 1 : length - to + 1,
          end: strand === '+' ? to : length - from,
          protein,
          hasStop,
        });
      }
    }
  }
  return orfs.sort((a, b) => a.start - b.start || a.end - b.end || (a.strand === '+' ? -1 : 1));
}
