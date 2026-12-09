import { GENETIC_CODES, type GeneticCodeKey } from '../tables/codons';
import { SHARP_ECOLI_WEIGHTS } from '../tables/sharpEcoli.generated';

export interface CodonRow {
  codon: string;
  aminoAcid: string;
  count: number;
  perThousand: number;
  /** Relative synonymous codon usage; null when the amino acid (or stop) does not occur. */
  rscu: number | null;
}

export interface CodonUsage {
  /** Complete codons of A, C, G and T, read in frame 1. */
  codons: number;
  /** Complete codons with another letter (such as N), left out of every number. */
  ambiguous: number;
  /** Bases after the last complete codon. */
  trailing: number;
  /** 1-based positions of stop codons before the last codon. */
  internalStops: number[];
  rows: CodonRow[];
  gc: number;
  gc1: number;
  gc2: number;
  gc3: number;
  /** Codon Adaptation Index against Sharp & Li's E. coli weights; null for codes other than 1 and 11, or with no codon to score. */
  cai: number | null;
}

/** Codes whose codon assignments match the standard code, so the E. coli weights apply. */
const CAI_CODES: ReadonlySet<GeneticCodeKey> = new Set(['standard', 'bacterial']);

/**
 * Geometric mean of the Sharp & Li (1987) weights over the codons, leaving out ATG, TGG and stops (as Biopython's
 * CodonAdaptationIndex.calculate does).
 */
export function codonAdaptationIndex(codons: readonly string[]): number | null {
  let logSum = 0;
  let scored = 0;
  for (const codon of codons) {
    const weight = SHARP_ECOLI_WEIGHTS[codon];
    if (weight === undefined || codon === 'ATG' || codon === 'TGG') continue;
    logSum += Math.log(weight);
    scored++;
  }
  return scored === 0 ? null : Math.exp(logSum / scored);
}

export function codonUsage(sequence: string, code: GeneticCodeKey = 'standard'): CodonUsage {
  const table = GENETIC_CODES[code].codons;
  const dna = sequence.toUpperCase().replaceAll('U', 'T');
  const completeCount = Math.floor(dna.length / 3);
  const counts = new Map(Object.keys(table).map((codon) => [codon, 0]));
  const counted: string[] = [];
  const internalStops: number[] = [];
  const gcAt = [0, 0, 0];

  for (let i = 0; i < completeCount; i++) {
    const codon = dna.slice(3 * i, 3 * i + 3);
    const count = counts.get(codon);
    if (count === undefined) continue;
    counts.set(codon, count + 1);
    counted.push(codon);
    if (table[codon] === '*' && i < completeCount - 1) internalStops.push(i + 1);
    for (let position = 0; position < 3; position++) if (codon[position] === 'G' || codon[position] === 'C') gcAt[position]++;
  }

  const familyTotals = new Map<string, number>();
  const familySizes = new Map<string, number>();
  for (const [codon, aminoAcid] of Object.entries(table)) {
    familyTotals.set(aminoAcid, (familyTotals.get(aminoAcid) ?? 0) + counts.get(codon)!);
    familySizes.set(aminoAcid, (familySizes.get(aminoAcid) ?? 0) + 1);
  }

  const n = counted.length;
  const rows = Object.entries(table).map(([codon, aminoAcid]) => {
    const count = counts.get(codon)!;
    const total = familyTotals.get(aminoAcid)!;
    return {
      codon,
      aminoAcid,
      count,
      perThousand: n === 0 ? 0 : (count / n) * 1000,
      rscu: total === 0 ? null : (count * familySizes.get(aminoAcid)!) / total,
    };
  });
  const fraction = (gc: number) => (n === 0 ? 0 : gc / n);

  return {
    codons: n,
    ambiguous: completeCount - n,
    trailing: dna.length % 3,
    internalStops,
    rows,
    gc: n === 0 ? 0 : (gcAt[0] + gcAt[1] + gcAt[2]) / (3 * n),
    gc1: fraction(gcAt[0]),
    gc2: fraction(gcAt[1]),
    gc3: fraction(gcAt[2]),
    cai: CAI_CODES.has(code) ? codonAdaptationIndex(counted) : null,
  };
}
