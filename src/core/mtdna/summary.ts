import type { MtVariant } from './calls';

export type FractionBand = 'homoplasmic' | 'heteroplasmic' | 'low-level' | 'unknown';

/** At or above this share of reads a variant is treated as present in essentially every copy (homoplasmic). */
export const HOMOPLASMIC_FROM = 0.95;
/** The conventional lower limit for reporting heteroplasmy, used by gnomAD. Below it calls are often sequencing noise. */
export const HETEROPLASMIC_FROM = 0.1;

export function fractionBand(fraction: number | null): FractionBand {
  if (fraction === null) return 'unknown';
  if (fraction >= HOMOPLASMIC_FROM) return 'homoplasmic';
  return fraction >= HETEROPLASMIC_FROM ? 'heteroplasmic' : 'low-level';
}

export interface MtSummary {
  total: number;
  byBand: Record<FractionBand, number>;
  inProteinGenes: number;
  meanDepth: number | null;
}

export function summarise(variants: readonly MtVariant[]): MtSummary {
  const byBand: Record<FractionBand, number> = { homoplasmic: 0, heteroplasmic: 0, 'low-level': 0, unknown: 0 };
  let depthTotal = 0;
  let depthCount = 0;
  let inProteinGenes = 0;
  for (const variant of variants) {
    byBand[fractionBand(variant.alleleFraction)]++;
    if (variant.depth !== null) {
      depthTotal += variant.depth;
      depthCount++;
    }
    if (variant.effects.length > 0) inProteinGenes++;
  }
  return { total: variants.length, byBand, inProteinGenes, meanDepth: depthCount > 0 ? depthTotal / depthCount : null };
}

const cell = (value: string | number | null) => (value === null ? '' : String(value));

export function variantsToTsv(variants: readonly MtVariant[]): string {
  const rows = variants.map((variant) =>
    [
      variant.sample,
      variant.position,
      variant.ref,
      variant.alt,
      variant.label,
      cell(variant.alleleFraction),
      cell(variant.depth),
      cell(variant.filter),
      variant.loci.join(', '),
      variant.effects.join('; '),
      variant.notes.join('; '),
    ].join('\t'),
  );
  return ['Sample\tPosition\tRef\tAlt\tVariant\tAlleleFraction\tDepth\tFilter\tGenes\tProteinEffect\tNotes', ...rows].join('\n');
}
