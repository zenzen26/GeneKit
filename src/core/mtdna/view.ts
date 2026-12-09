import type { MtCall, MtVariant } from './calls';
import { annotateCall } from './calls';
import type { MtComparison } from './compare';
import { fractionBand } from './summary';

/**
 * Which calls the Heteroplasmy Map shows, in what order. Two kinds of filter:
 * - quality (PASS only, minimum depth) decides which calls are trusted at all, so it also feeds the haplogroup and the
 *   sample comparison;
 * - display (minimum level, hide homoplasmic, differences only) only thins the map and table.
 */

export interface QualityFilter {
  /** Drop calls whose FILTER is set to anything but PASS (an unfiltered "." call is kept). */
  passOnly: boolean;
  /** Drop calls with fewer reads than this. Calls with no depth are kept. */
  minDepth: number;
}

export interface DisplayFilter {
  /** Hide calls below this allele fraction, in percent. Calls with no fraction are kept. */
  minPercent: number;
  hideHomoplasmic: boolean;
  /** Comparison only: hide variants both samples share at a similar level. */
  onlyDifferences: boolean;
}

export type SortBy = 'position' | 'fraction';

export const passesQuality = (call: Pick<MtCall, 'filter' | 'depth'>, { passOnly, minDepth }: QualityFilter) =>
  (!passOnly || call.filter === null || call.filter === 'PASS') && (call.depth === null || call.depth >= minDepth);

/** One sample's calls that pass the quality filter, annotated. */
export function sampleVariants(calls: readonly MtCall[], sample: string, quality: QualityFilter): MtVariant[] {
  return calls.filter((call) => call.sample === sample && passesQuality(call, quality)).map(annotateCall);
}

const isHomoplasmic = (fraction: number | null) => fractionBand(fraction) === 'homoplasmic';
const aboveMin = (fraction: number | null, minPercent: number) => fraction === null || fraction * 100 >= minPercent;

/** The variants to show for one sample, sorted by position or by allele fraction (largest first, unknown last). */
export function visibleVariants(variants: readonly MtVariant[], display: DisplayFilter, sortBy: SortBy): MtVariant[] {
  const kept = variants.filter((variant) => aboveMin(variant.alleleFraction, display.minPercent) && !(display.hideHomoplasmic && isHomoplasmic(variant.alleleFraction)));
  return sortBy === 'fraction'
    ? kept.sort((a, b) => (b.alleleFraction ?? -Infinity) - (a.alleleFraction ?? -Infinity) || a.position - b.position)
    : kept.sort((a, b) => a.position - b.position);
}

/** The comparison rows to show, sorted by position or by size of change (largest first, unknown change last). */
export function visibleComparisons(rows: readonly MtComparison[], display: DisplayFilter, sortBy: SortBy): MtComparison[] {
  const kept = rows.filter((row) => {
    const fractions = [row.first, row.second].filter((variant) => variant !== null).map((variant) => variant.alleleFraction);
    if (display.onlyDifferences && row.status === 'shared') return false;
    if (display.hideHomoplasmic && row.status === 'shared' && fractions.every(isHomoplasmic)) return false;
    return fractions.some((fraction) => aboveMin(fraction, display.minPercent));
  });
  return sortBy === 'fraction'
    ? kept.sort((a, b) => (b.change === null ? -1 : Math.abs(b.change)) - (a.change === null ? -1 : Math.abs(a.change)) || a.position - b.position)
    : kept;
}
