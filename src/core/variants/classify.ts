import type { VcfRecord } from '../parse/vcf';

export type VariantType = 'SNV' | 'MNV' | 'insertion' | 'deletion' | 'indel' | 'other' | 'mixed';

const PURINES = new Set(['A', 'G']);

export function altType(ref: string, alt: string): Exclude<VariantType, 'mixed'> {
  if (!/^[ACGTN]+$/i.test(ref) || !/^[ACGTN]+$/i.test(alt)) return 'other';
  if (ref.length === alt.length) return ref.length === 1 ? 'SNV' : 'MNV';
  if (alt.length > ref.length && alt.toUpperCase().startsWith(ref.toUpperCase())) return 'insertion';
  if (ref.length > alt.length && ref.toUpperCase().startsWith(alt.toUpperCase())) return 'deletion';
  return 'indel';
}

export function recordType(record: Pick<VcfRecord, 'ref' | 'alt'>): VariantType {
  const types = new Set(record.alt.map((alt) => altType(record.ref, alt)));
  if (types.size === 0) return 'other';
  return types.size === 1 ? [...types][0] : 'mixed';
}

export function isTransition(ref: string, alt: string): boolean {
  const a = ref.toUpperCase();
  const b = alt.toUpperCase();
  return a !== b && PURINES.has(a) === PURINES.has(b);
}

export const isIndelType = (type: VariantType) => type === 'insertion' || type === 'deletion' || type === 'indel';
