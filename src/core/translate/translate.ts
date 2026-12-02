import { GENETIC_CODES, type GeneticCodeKey } from '../tables/codons';

export interface TranslateOptions {
  code?: GeneticCodeKey;
  toStop?: boolean;
}

export function translate(sequence: string, { code = 'standard', toStop = false }: TranslateOptions = {}): string {
  const table = GENETIC_CODES[code].codons;
  const dna = sequence.toUpperCase().replaceAll('U', 'T');
  let protein = '';
  for (let i = 0; i + 3 <= dna.length; i += 3) {
    const aminoAcid = table[dna.slice(i, i + 3)] ?? 'X';
    if (toStop && aminoAcid === '*') break;
    protein += aminoAcid;
  }
  return protein;
}
