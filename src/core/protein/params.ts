import { AMINO_ACID_MASS, KYTE_DOOLITTLE } from '../tables/aminoAcids';
import { DIWV } from '../tables/instability.generated';
import { compensatedSum } from '../stats/sum';
import { proteinMass } from '../translate/proteinMass';

export const STANDARD_AMINO_ACIDS = 'ACDEFGHIKLMNPQRSTVWY';

export interface Composition {
  letter: string;
  count: number;
  /** Share of the whole length, 0–100, as Biopython's amino_acids_percent. */
  percent: number;
}

/** ExPASy ProtParam-style values, matching Biopython 1.88 ProteinAnalysis. `null` where Biopython raises an error. */
export interface ProteinParams {
  length: number;
  /** The 20 standard amino acids, then any other letters, each in alphabetical order. */
  composition: Composition[];
  /** Letters other than the 20 standard amino acids, in alphabetical order. */
  nonStandard: string[];
  averageMass: number | null;
  monoisotopicMass: number | null;
  isoelectricPoint: number;
  /** Molar extinction coefficient at 280 nm in water (M⁻¹ cm⁻¹): all Cys reduced, and all Cys pairs as cystines. */
  extinctionReduced: number;
  extinctionCystines: number;
  gravy: number | null;
  instabilityIndex: number | null;
  aromaticity: number;
  helix: number;
  turn: number;
  sheet: number;
}

// Bjellqvist pK values, from Biopython 1.88 Bio.SeqUtils.IsoelectricPoint. Order matters: Biopython sums in this order.
const POSITIVE_PK: readonly [string, number][] = [['Nterm', 7.5], ['K', 10.0], ['R', 12.0], ['H', 5.98]];
const NEGATIVE_PK: readonly [string, number][] = [['Cterm', 3.55], ['D', 4.05], ['E', 4.45], ['C', 9.0], ['Y', 10.0]];
const PK_C_TERMINAL: Readonly<Record<string, number>> = { D: 4.55, E: 4.75 };
const PK_N_TERMINAL: Readonly<Record<string, number>> = { A: 7.59, M: 7.0, S: 6.93, P: 8.36, T: 6.82, V: 7.44, E: 7.7 };

function countLetters(protein: string): Map<string, number> {
  const counts = new Map<string, number>();
  for (const letter of protein) counts.set(letter, (counts.get(letter) ?? 0) + 1);
  return counts;
}

/** Biopython's bisection, including its start (7.775), bounds (4.05–12) and stopping width (0.0001). */
function isoelectricPoint(protein: string, counts: Map<string, number>): number {
  const count = (key: string) => (key === 'Nterm' || key === 'Cterm' ? 1 : (counts.get(key) ?? 0));
  const positive = POSITIVE_PK.map(([key, pK]): [number, number] => [count(key), key === 'Nterm' ? (PK_N_TERMINAL[protein[0]] ?? pK) : pK]);
  const negative = NEGATIVE_PK.map(([key, pK]): [number, number] => [count(key), key === 'Cterm' ? (PK_C_TERMINAL[protein.at(-1)!] ?? pK) : pK]);
  const charge = (pH: number) => {
    let plus = 0;
    for (const [n, pK] of positive) plus += n * (1 / (10 ** (pH - pK) + 1));
    let minus = 0;
    for (const [n, pK] of negative) minus += n * (1 / (10 ** (pK - pH) + 1));
    return plus - minus;
  };
  let pH = 7.775;
  let low = 4.05;
  let high = 12;
  while (high - low > 0.0001) {
    if (charge(pH) > 0) low = pH;
    else high = pH;
    pH = (low + high) / 2;
  }
  return pH;
}

function instabilityIndex(protein: string): number | null {
  let score = 0;
  for (let i = 0; i < protein.length - 1; i++) {
    const weight = DIWV[protein[i]]?.[protein[i + 1]];
    if (weight === undefined) return null;
    score += weight;
  }
  return (10 / protein.length) * score;
}

function gravy(protein: string): number | null {
  for (const letter of protein) if (!(letter in KYTE_DOOLITTLE)) return null;
  return compensatedSum(Array.from(protein, (letter) => KYTE_DOOLITTLE[letter])) / protein.length;
}

/** Takes an uppercase protein without a trailing stop. Letters other than A–Z are refused. */
export function proteinParams(protein: string): ProteinParams {
  if (!protein) throw new Error('The sequence is empty.');
  const bad = protein.match(/[^A-Z]/);
  if (bad) {
    const why = bad[0] === '*' ? ' (a stop inside the protein; split the sequence there)' : '';
    throw new Error(`"${bad[0]}"${why} is not an amino acid letter, so protein parameters can't be calculated.`);
  }

  const length = protein.length;
  const counts = countLetters(protein);
  const count = (letter: string) => counts.get(letter) ?? 0;
  const fraction = (letters: string) => compensatedSum(Array.from(letters, (letter) => (count(letter) * 100) / length / 100));
  const nonStandard = [...counts.keys()].filter((letter) => !STANDARD_AMINO_ACIDS.includes(letter)).sort();
  const composition = [...STANDARD_AMINO_ACIDS, ...nonStandard].map((letter) => ({ letter, count: count(letter), percent: (count(letter) * 100) / length }));
  const weighable = [...counts.keys()].every((letter) => letter in AMINO_ACID_MASS);
  const extinctionReduced = count('W') * 5500 + count('Y') * 1490;

  return {
    length,
    composition,
    nonStandard,
    averageMass: weighable ? proteinMass(protein) : null,
    monoisotopicMass: weighable ? proteinMass(protein, true) : null,
    isoelectricPoint: isoelectricPoint(protein, counts),
    extinctionReduced,
    extinctionCystines: extinctionReduced + Math.floor(count('C') / 2) * 125,
    gravy: gravy(protein),
    instabilityIndex: instabilityIndex(protein),
    aromaticity: fraction('YWF'),
    helix: fraction('EMALK'),
    turn: fraction('NPGSD'),
    sheet: fraction('VIYFWLT'),
  };
}
