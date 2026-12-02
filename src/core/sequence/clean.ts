import { NUCLEOTIDE_CODES, PROTEIN_CODES } from '../tables/iupac';

export type SequenceType = 'dna' | 'rna' | 'protein' | 'unknown';

export function cleanSequence(raw: string): string {
  return raw.replace(/[\s\d]+/g, '').toUpperCase();
}

export function invalidCharacters(sequence: string, type: Exclude<SequenceType, 'unknown'>): string[] {
  const allowed = type === 'protein' ? PROTEIN_CODES : NUCLEOTIDE_CODES;
  const bad = new Set<string>();
  for (const char of sequence) {
    if (!allowed.has(char) || (type === 'dna' && char === 'U') || (type === 'rna' && char === 'T')) bad.add(char);
  }
  return [...bad].sort();
}

export function detectType(sequence: string): SequenceType {
  if (!sequence) return 'unknown';
  const chars = new Set(sequence);
  const hasT = chars.has('T');
  const hasU = chars.has('U');
  const nucleotideLike = [...chars].every((c) => NUCLEOTIDE_CODES.has(c));
  let plain = 0;
  for (const c of sequence) if ('ACGTUN'.includes(c)) plain++;
  const unambiguous = plain / sequence.length;
  if (nucleotideLike && unambiguous >= 0.9) return hasT && hasU ? 'unknown' : hasU ? 'rna' : 'dna';
  if ([...chars].every((c) => PROTEIN_CODES.has(c))) return 'protein';
  return 'unknown';
}
