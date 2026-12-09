import { GENETIC_CODE_DATA } from './geneticCodes.generated';

const BASES = 'TCAG';

export interface GeneticCode {
  id: number;
  name: string;
  codons: Readonly<Record<string, string>>;
  starts: readonly string[];
}

export type GeneticCodeKey = keyof typeof GENETIC_CODE_DATA;

function buildCodons(aminoAcids: string): Record<string, string> {
  const codons: Record<string, string> = {};
  let i = 0;
  for (const a of BASES) for (const b of BASES) for (const c of BASES) codons[a + b + c] = aminoAcids[i++];
  return codons;
}

/** The NCBI genetic codes, in table-number order. */
export const GENETIC_CODES = Object.fromEntries(
  Object.entries(GENETIC_CODE_DATA).map(([key, { id, name, aminoAcids, starts }]) => [key, { id, name, codons: buildCodons(aminoAcids), starts }]),
) as Record<string, GeneticCode> as Record<GeneticCodeKey, GeneticCode>;
