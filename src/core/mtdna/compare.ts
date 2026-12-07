import type { MtVariant } from './calls';

export type ComparisonStatus = 'shared' | 'changed' | 'only-first' | 'only-second';

/** A change in allele fraction of at least this much (10 percentage points) counts as a changed level by default. */
export const DEFAULT_CHANGE_FROM = 0.1;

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
  status: ComparisonStatus;
}

const keyOf = (variant: MtVariant) => `${variant.position}:${variant.ref.toUpperCase()}>${variant.alt.toUpperCase()}`;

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
    const status: ComparisonStatus = !two ? 'only-first' : !one ? 'only-second' : change !== null && Math.abs(change) >= changeFrom - 1e-9 ? 'changed' : 'shared';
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
