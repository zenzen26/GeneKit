import type { VcfRecord } from '../parse/vcf';
import { altType, isTransition, recordType, type VariantType } from './classify';

export interface VcfSummary {
  variants: number;
  byType: Record<VariantType, number>;
  pass: number;
  notPass: number;
  transitions: number;
  transversions: number;
  tsTv: number | null;
  chromosomes: [string, number][];
  minQual: number | null;
  maxQual: number | null;
}

export function createVcfSummary() {
  const byType: Record<VariantType, number> = { SNV: 0, MNV: 0, insertion: 0, deletion: 0, indel: 0, other: 0, mixed: 0 };
  const chromosomes = new Map<string, number>();
  let variants = 0;
  let pass = 0;
  let transitions = 0;
  let transversions = 0;
  let minQual: number | null = null;
  let maxQual: number | null = null;

  return {
    add(record: VcfRecord): void {
      variants++;
      byType[recordType(record)]++;
      chromosomes.set(record.chrom, (chromosomes.get(record.chrom) ?? 0) + 1);
      if (record.filter?.length === 1 && record.filter[0] === 'PASS') pass++;
      for (const alt of record.alt) {
        if (altType(record.ref, alt) !== 'SNV') continue;
        if (isTransition(record.ref, alt)) transitions++;
        else transversions++;
      }
      if (record.qual !== null) {
        minQual = minQual === null ? record.qual : Math.min(minQual, record.qual);
        maxQual = maxQual === null ? record.qual : Math.max(maxQual, record.qual);
      }
    },

    result(): VcfSummary {
      return {
        variants,
        byType,
        pass,
        notPass: variants - pass,
        transitions,
        transversions,
        tsTv: transversions === 0 ? null : transitions / transversions,
        chromosomes: [...chromosomes],
        minQual,
        maxQual,
      };
    },
  };
}
