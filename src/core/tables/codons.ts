const BASES = 'TCAG';

export interface GeneticCode {
  id: number;
  name: string;
  codons: Readonly<Record<string, string>>;
  starts: readonly string[];
}

function buildCodons(aminoAcids: string): Record<string, string> {
  const codons: Record<string, string> = {};
  let i = 0;
  for (const a of BASES) for (const b of BASES) for (const c of BASES) codons[a + b + c] = aminoAcids[i++];
  return codons;
}

export const GENETIC_CODES = {
  standard: {
    id: 1,
    name: 'Standard',
    codons: buildCodons('FFLLSSSSYY**CC*WLLLLPPPPHHQQRRRRIIIMTTTTNNKKSSRRVVVVAAAADDEEGGGG'),
    starts: ['TTG', 'CTG', 'ATG'],
  },
  vertebrateMito: {
    id: 2,
    name: 'Vertebrate Mitochondrial',
    codons: buildCodons('FFLLSSSSYY**CCWWLLLLPPPPHHQQRRRRIIMMTTTTNNKKSS**VVVVAAAADDEEGGGG'),
    starts: ['ATT', 'ATC', 'ATA', 'ATG', 'GTG'],
  },
} as const satisfies Record<string, GeneticCode>;

export type GeneticCodeKey = keyof typeof GENETIC_CODES;
