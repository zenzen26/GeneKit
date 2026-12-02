import type { GeneticCode } from './codons';

export type CodonAlphabet = 'dna' | 'rna';

export interface CodonRow {
  codon: string;
  letter: string;
}

export interface CodonColumn {
  first: string;
  rows: CodonRow[];
}

const BASES = ['T', 'C', 'A', 'G'] as const;

export function codonColumns(code: Pick<GeneticCode, 'codons'>, alphabet: CodonAlphabet): CodonColumn[] {
  const show = (codon: string) => (alphabet === 'rna' ? codon.replaceAll('T', 'U') : codon);
  return BASES.map((first) => ({
    first: show(first),
    rows: BASES.flatMap((second) =>
      BASES.map((third) => {
        const codon = first + second + third;
        return { codon: show(codon), letter: code.codons[codon] };
      }),
    ),
  }));
}
