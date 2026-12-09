import { fisherExact } from '../stats/fisher';
import type { MtVariant } from './calls';
import { normalizeAllele } from './normalize';

export type ComparisonStatus = 'shared' | 'changed' | 'only-first' | 'only-second';

/** A change in allele fraction of at least this much (10 percentage points) counts as a changed level by default. */
export const DEFAULT_CHANGE_FROM = 0.1;

/**
 * When both samples give a read depth, a change also has to be unlikely to be sampling noise: Fisher's exact test on
 * the alt and ref read counts must give p below this. At 30 reads a 15-point shift is noise; at 3,000 it is not.
 */
export const CHANGE_P_VALUE = 0.01;

export interface MtComparison {
  key: string;
  position: number;
  ref: string;
  alt: string;
  label: string;
  loci: string[];
  effects: string[];
  notes: string[];
  first: MtVariant | null;
  second: MtVariant | null;
  /**
   * Second minus first, from -1 to 1. A variant the other sample does not list counts as 0 there, which may really
   * mean too few reads or a level below the caller's cut-off. Null when either fraction is not given.
   */
  change: number | null;
  /** Fisher's exact test of the two samples' read counts; null when either depth or fraction is unknown. */
  pValue: number | null;
  status: ComparisonStatus;
}

/** Matches on the left-aligned allele, so an indel written differently in the two files still pairs up. */
const keyOf = (variant: MtVariant) => {
  const { position, ref, alt } = normalizeAllele(variant);
  return `${position}:${ref}>${alt}`;
};

/** Fisher's exact test on alt/ref read counts reconstructed from fraction × depth. */
function changePValue(one: MtVariant, two: MtVariant): number | null {
  if (one.alleleFraction === null || two.alleleFraction === null || !one.depth || !two.depth) return null;
  const altOne = Math.round(one.alleleFraction * one.depth);
  const altTwo = Math.round(two.alleleFraction * two.depth);
  return fisherExact(altOne, one.depth - altOne, altTwo, two.depth - altTwo);
}

function byKey(variants: readonly MtVariant[]) {
  const map = new Map<string, MtVariant>();
  for (const variant of variants) if (!map.has(keyOf(variant))) map.set(keyOf(variant), variant);
  return map;
}

/** Lines up two samples' variants by position and allele, sorted by position. */
export function compareSamples(first: readonly MtVariant[], second: readonly MtVariant[], changeFrom = DEFAULT_CHANGE_FROM): MtComparison[] {
  const a = byKey(first);
  const b = byKey(second);
  const keys = new Set([...a.keys(), ...b.keys()]);
  const rows: MtComparison[] = [];
  for (const key of keys) {
    const one = a.get(key) ?? null;
    const two = b.get(key) ?? null;
    const either = (one ?? two)!;
    const fractionOne = one ? one.alleleFraction : 0;
    const fractionTwo = two ? two.alleleFraction : 0;
    const change = fractionOne === null || fractionTwo === null ? null : fractionTwo - fractionOne;
    const pValue = one && two ? changePValue(one, two) : null;
    const bigEnough = change !== null && Math.abs(change) >= changeFrom - 1e-9;
    const status: ComparisonStatus = !two ? 'only-first' : !one ? 'only-second' : bigEnough && (pValue === null || pValue < CHANGE_P_VALUE) ? 'changed' : 'shared';
    rows.push({
      key,
      position: either.position,
      ref: either.ref,
      alt: either.alt,
      label: either.label,
      loci: either.loci,
      effects: either.effects,
      notes: either.notes,
      first: one,
      second: two,
      change,
      pValue,
      status,
    });
  }
  return rows.sort((x, y) => x.position - y.position || x.alt.localeCompare(y.alt));
}

export function countStatuses(rows: readonly MtComparison[]): Record<ComparisonStatus, number> {
  const counts: Record<ComparisonStatus, number> = { shared: 0, changed: 0, 'only-first': 0, 'only-second': 0 };
  for (const row of rows) counts[row.status]++;
  return counts;
}

const cell = (value: number | null | undefined) => (value === null || value === undefined ? '' : String(value));
const round = (value: number | null) => (value === null ? null : Math.round(value * 1e6) / 1e6);

export const STATUS_TEXT: Record<ComparisonStatus, string> = {
  shared: 'In both',
  changed: 'Level changed',
  'only-first': 'Only in first',
  'only-second': 'Only in second',
};

export function comparisonToTsv(rows: readonly MtComparison[], firstName: string, secondName: string): string {
  const lines = rows.map((row) =>
    [
      row.position,
      row.ref,
      row.alt,
      row.label,
      cell(row.first?.alleleFraction),
      cell(row.second?.alleleFraction),
      cell(round(row.change)),
      STATUS_TEXT[row.status],
      cell(row.first?.depth),
      cell(row.second?.depth),
      row.loci.join(', '),
      row.effects.join('; '),
      row.notes.join('; '),
    ].join('\t'),
  );
  const header = `Position\tRef\tAlt\tVariant\tAlleleFraction_${firstName}\tAlleleFraction_${secondName}\tChange\tStatus\tDepth_${firstName}\tDepth_${secondName}\tGenes\tProteinEffect\tNotes`;
  return [header, ...lines].join('\n');
}
