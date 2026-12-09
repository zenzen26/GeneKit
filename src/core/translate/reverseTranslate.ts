import { GENETIC_CODES, type GeneticCodeKey } from '../tables/codons';
import { IUPAC_BASES } from '../tables/iupac';

/** Ambiguous amino acid codes, and what they stand for. X is any amino acid. */
const AMBIGUOUS: Readonly<Record<string, string>> = { B: 'DN', Z: 'EQ', J: 'IL' };

/** The IUPAC letter for each set of bases, keyed by the bases in ACGT order. */
const LETTER_FOR_BASES: Readonly<Record<string, string>> = Object.fromEntries(
  Object.entries(IUPAC_BASES)
    .filter(([letter]) => letter !== 'U')
    .map(([letter, bases]) => [[...bases].sort().join(''), letter]),
);

/** The single IUPAC codon covering every codon given: each position is the union of the bases seen there. */
export function degenerateCodon(codons: readonly string[]): string {
  let pattern = '';
  for (let position = 0; position < 3; position++) {
    const bases = [...new Set(codons.map((codon) => codon[position]))].sort().join('');
    pattern += LETTER_FOR_BASES[bases];
  }
  return pattern;
}

/** Every concrete codon an IUPAC codon stands for. */
export function expandCodon(pattern: string): string[] {
  let codons = [''];
  for (const letter of pattern) codons = codons.flatMap((start) => [...IUPAC_BASES[letter]].map((base) => start + base));
  return codons;
}

export interface BackCodon {
  /** The amino acid (or stop, *) as written. */
  aminoAcid: string;
  pattern: string;
  /**
   * Amino acids (sorted, * for stop) that the pattern also encodes. A single IUPAC codon cannot be exact for an amino
   * acid whose codons sit in different blocks of the table, such as leucine (CTN and TTR): YTN also covers TTY, which
   * is phenylalanine.
   */
  alsoMatches: string[];
}

/** One IUPAC codon per amino acid (and stop) for a genetic code, with what each pattern encodes besides. */
export function backTranslationTable(codeKey: GeneticCodeKey): Map<string, BackCodon> {
  const { codons } = GENETIC_CODES[codeKey];
  const byAmino = new Map<string, string[]>();
  for (const [codon, amino] of Object.entries(codons)) byAmino.set(amino, [...(byAmino.get(amino) ?? []), codon]);

  const table = new Map<string, BackCodon>();
  const add = (letter: string, members: string) => {
    const all = [...members].flatMap((amino) => byAmino.get(amino) ?? []);
    if (all.length === 0) return;
    const pattern = degenerateCodon(all);
    const encoded = new Set(expandCodon(pattern).map((codon) => codons[codon]));
    const alsoMatches = [...encoded].filter((amino) => !members.includes(amino)).sort();
    table.set(letter, { aminoAcid: letter, pattern, alsoMatches });
  };
  for (const amino of byAmino.keys()) add(amino, amino);
  for (const [letter, members] of Object.entries(AMBIGUOUS)) add(letter, members);
  table.set('X', { aminoAcid: 'X', pattern: 'NNN', alsoMatches: [] });
  return table;
}

export interface BackTranslation {
  sequence: string;
  /** 1-based positions whose codon also encodes other amino acids. */
  inexact: { position: number; aminoAcid: string; pattern: string; alsoMatches: string[] }[];
}

/** Back-translates a protein into one degenerate (IUPAC) DNA sequence, the way EMBOSS backtranambig does. */
export function reverseTranslate(protein: string, codeKey: GeneticCodeKey = 'standard'): BackTranslation {
  const table = backTranslationTable(codeKey);
  const parts: string[] = [];
  const inexact: BackTranslation['inexact'] = [];
  const unknown = new Set<string>();
  for (let i = 0; i < protein.length; i++) {
    const letter = protein[i].toUpperCase();
    const entry = table.get(letter);
    if (!entry) {
      unknown.add(letter);
      continue;
    }
    parts.push(entry.pattern);
    if (entry.alsoMatches.length > 0) inexact.push({ position: i + 1, aminoAcid: letter, pattern: entry.pattern, alsoMatches: entry.alsoMatches });
  }
  if (unknown.size > 0) {
    const list = [...unknown].sort().join(', ');
    const special = [...unknown].some((letter) => letter === 'U' || letter === 'O');
    throw new Error(
      `Cannot back-translate ${list}.${special ? ' Selenocysteine (U) and pyrrolysine (O) are read from stop codons in special contexts, so they have no codon of their own here.' : ' Use one-letter amino acid codes, * for stop and X for any amino acid.'}`,
    );
  }
  return { sequence: parts.join(''), inexact };
}
