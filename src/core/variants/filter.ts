import type { VcfRecord, VcfValue } from '../parse/vcf';
import { isIndelType, recordType } from './classify';

export interface VariantFilter {
  minQual?: number;
  passOnly?: boolean;
  minDepth?: number;
  minAlleleFraction?: number;
  maxAlleleFraction?: number;
  type?: 'all' | 'snv' | 'indel';
  chrom?: string;
}

const AF_KEYS = ['AF', 'VAF', 'HF'];

function firstNumber(value: VcfValue | undefined): number | null {
  const first = Array.isArray(value) ? value[0] : value;
  const number = typeof first === 'string' && first.trim() !== '' ? Number(first) : first;
  return typeof number === 'number' && Number.isFinite(number) ? number : null;
}

export function depthOf(record: VcfRecord): number | null {
  const fromInfo = firstNumber(record.info.DP);
  if (fromInfo !== null) return fromInfo;
  const sample = Object.values(record.samples)[0];
  return sample ? firstNumber(sample.DP) : null;
}

export function alleleFractionOf(record: VcfRecord): number | null {
  for (const key of AF_KEYS) {
    const fromInfo = firstNumber(record.info[key]);
    if (fromInfo !== null) return fromInfo;
  }
  const sample = Object.values(record.samples)[0];
  if (!sample) return null;
  for (const key of AF_KEYS) {
    const fromSample = firstNumber(sample[key]);
    if (fromSample !== null) return fromSample;
  }
  return null;
}

export function passesFilter(record: VcfRecord, filter: VariantFilter): boolean {
  if (filter.chrom && record.chrom !== filter.chrom) return false;
  if (filter.passOnly && !(record.filter?.length === 1 && record.filter[0] === 'PASS')) return false;
  if (filter.minQual !== undefined && !(record.qual !== null && record.qual >= filter.minQual)) return false;

  if (filter.minDepth !== undefined) {
    const depth = depthOf(record);
    if (depth === null || depth < filter.minDepth) return false;
  }

  if (filter.minAlleleFraction !== undefined || filter.maxAlleleFraction !== undefined) {
    const fraction = alleleFractionOf(record);
    if (fraction === null) return false;
    if (filter.minAlleleFraction !== undefined && fraction < filter.minAlleleFraction) return false;
    if (filter.maxAlleleFraction !== undefined && fraction > filter.maxAlleleFraction) return false;
  }

  if (filter.type && filter.type !== 'all') {
    const type = recordType(record);
    if (filter.type === 'snv' && type !== 'SNV') return false;
    if (filter.type === 'indel' && !isIndelType(type)) return false;
  }
  return true;
}
