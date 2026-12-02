import { AMINO_ACIDS, type AminoAcid } from './aminoAcids';
import type { GeneticCode } from './codons';

export type Code = Pick<GeneticCode, 'codons' | 'starts'>;

export const STOP_ROW: AminoAcid = { letter: '*', three: 'Stop', name: 'Stop (termination)' };
export const AMINO_ROWS: readonly AminoAcid[] = [...AMINO_ACIDS, STOP_ROW];

const toDna = (text: string) => text.trim().toUpperCase().replaceAll('U', 'T');

export type CodonLookup =
  | { status: 'empty' }
  | { status: 'invalid' }
  | { status: 'prefix'; prefix: string; codons: string[] }
  | { status: 'found'; codon: string; letter: string; isStart: boolean };

export function lookupCodon(code: Code, text: string): CodonLookup {
  const query = toDna(text);
  if (!query) return { status: 'empty' };
  if (!/^[ACGT]{1,3}$/.test(query)) return { status: 'invalid' };
  if (query.length === 3) {
    return { status: 'found', codon: query, letter: code.codons[query], isStart: (code.starts as readonly string[]).includes(query) };
  }
  return { status: 'prefix', prefix: query, codons: Object.keys(code.codons).filter((codon) => codon.startsWith(query)) };
}

export interface AminoFilter {
  rows: readonly AminoAcid[];
  codon: string | null;
}

export function filterAminoAcids(code: Code, text: string): AminoFilter {
  const query = text.trim();
  if (!query) return { rows: AMINO_ROWS, codon: null };

  const dna = toDna(query);
  if (/^[ACGT]{3}$/.test(dna)) {
    const letter = code.codons[dna];
    return { rows: AMINO_ROWS.filter((row) => row.letter === letter), codon: dna };
  }

  const lower = query.toLowerCase();
  if (lower.length === 1) return { rows: AMINO_ROWS.filter((row) => row.letter.toLowerCase() === lower), codon: null };

  const exact = AMINO_ROWS.filter((row) => row.three.toLowerCase() === lower);
  if (exact.length > 0) return { rows: exact, codon: null };

  const startsWithWord = (row: AminoAcid) =>
    row.three.toLowerCase().startsWith(lower) || row.name.toLowerCase().split(/[\s()]+/).some((word) => word.startsWith(lower));
  return { rows: AMINO_ROWS.filter(startsWithWord), codon: null };
}
