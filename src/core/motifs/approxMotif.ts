import { IUPAC_BASES } from '../tables/iupac';
import { reverseComplement } from '../sequence/strand';
import type { MotifHit } from './findMotif';

export interface ApproxHit extends MotifHit {
  mismatches: number;
}

function scan(text: string, allowed: readonly string[], maxMismatches: number): { index: number; mismatches: number }[] {
  const hits: { index: number; mismatches: number }[] = [];
  for (let start = 0; start + allowed.length <= text.length; start++) {
    let mismatches = 0;
    for (let k = 0; k < allowed.length && mismatches <= maxMismatches; k++) {
      if (!allowed[k].includes(text[start + k])) mismatches++;
    }
    if (mismatches <= maxMismatches) hits.push({ index: start, mismatches });
  }
  return hits;
}

export function findMotifApprox(sequence: string, pattern: string, maxMismatches: number, { bothStrands = false } = {}): ApproxHit[] {
  const allowed = [...pattern.toUpperCase()].map((code) => {
    const bases = IUPAC_BASES[code];
    if (!bases) throw new Error(`"${code}" is not a nucleotide or IUPAC ambiguity code.`);
    return bases;
  });
  if (allowed.length === 0) throw new Error('Enter a motif to search for.');
  if (!Number.isInteger(maxMismatches) || maxMismatches < 0) throw new Error('Allowed mismatches must be a whole number, 0 or more.');

  const dna = sequence.toUpperCase().replaceAll('U', 'T');
  const hits: ApproxHit[] = scan(dna, allowed, maxMismatches).map(({ index, mismatches }) => ({
    start: index + 1,
    end: index + allowed.length,
    strand: '+',
    match: dna.slice(index, index + allowed.length),
    mismatches,
  }));

  if (bothStrands) {
    const reverse = reverseComplement(dna, 'dna');
    for (const { index, mismatches } of scan(reverse, allowed, maxMismatches)) {
      hits.push({
        start: dna.length - index - allowed.length + 1,
        end: dna.length - index,
        strand: '-',
        match: reverse.slice(index, index + allowed.length),
        mismatches,
      });
    }
  }
  return hits.sort((a, b) => a.start - b.start || (a.strand === '+' ? -1 : 1));
}
