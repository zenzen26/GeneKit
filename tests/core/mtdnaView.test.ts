import { describe, expect, it } from 'vitest';
import { RCRS_SEQUENCE } from '../../src/core/mtdna/annotate';
import { annotateCall, type MtCall } from '../../src/core/mtdna/calls';
import { compareSamples } from '../../src/core/mtdna/compare';
import { passesQuality, sampleVariants, visibleComparisons, visibleVariants } from '../../src/core/mtdna/view';

const call = (position: number, alleleFraction: number | null, extra: Partial<MtCall> = {}): MtCall => ({
  sample: 's', position, ref: RCRS_SEQUENCE[position - 1], alt: RCRS_SEQUENCE[position - 1] === 'A' ? 'G' : 'A', alleleFraction, depth: 1000, filter: 'PASS', ...extra,
});
const all = { minPercent: 0, hideHomoplasmic: false, onlyDifferences: false };
const anyQuality = { passOnly: false, minDepth: 0 };

describe('quality filters', () => {
  it('keeps PASS and unfiltered calls, and calls with enough or unknown depth', () => {
    const quality = { passOnly: true, minDepth: 100 };
    expect(passesQuality({ filter: 'PASS', depth: 500 }, quality)).toBe(true);
    expect(passesQuality({ filter: null, depth: null }, quality)).toBe(true);
    expect(passesQuality({ filter: 'strand_bias', depth: 500 }, quality)).toBe(false);
    expect(passesQuality({ filter: 'PASS', depth: 99 }, quality)).toBe(false);
    expect(passesQuality({ filter: 'strand_bias', depth: 5 }, anyQuality)).toBe(true);
  });

  it('picks one sample’s passing calls and annotates them', () => {
    const calls = [call(3243, 0.3), call(73, 1, { filter: 'weak_evidence' }), call(263, 1, { sample: 'other' })];
    expect(sampleVariants(calls, 's', { passOnly: true, minDepth: 0 }).map((v) => v.label)).toEqual(['A3243G']);
  });
});

describe('display filters and sorting', () => {
  const variants = [call(9000, 0.05), call(73, 1), call(3243, 0.4), call(500, null)].map(annotateCall);

  it('sorts by fraction with unknown fractions last', () => {
    expect(visibleVariants(variants, all, 'fraction').map((v) => v.position)).toEqual([73, 3243, 9000, 500]);
    expect(visibleVariants(variants, all, 'position').map((v) => v.position)).toEqual([73, 500, 3243, 9000]);
  });

  it('hides low levels and homoplasmic calls but keeps unknown fractions', () => {
    expect(visibleVariants(variants, { ...all, minPercent: 10, hideHomoplasmic: true }, 'position').map((v) => v.position)).toEqual([500, 3243]);
  });

  it('sorts comparisons by size of change, unknown change last (it used to sort first)', () => {
    const first = [call(3243, 0.2, { depth: 20000 }), call(73, null), call(8993, 0.5, { depth: 20000 })].map(annotateCall);
    const second = [call(3243, 0.6, { depth: 20000 }), call(73, 0.9), call(8993, 0.45, { depth: 20000 })].map(annotateCall);
    const rows = visibleComparisons(compareSamples(first, second), all, 'fraction');
    expect(rows.map((row) => row.position)).toEqual([3243, 8993, 73]);
    expect(visibleComparisons(compareSamples(first, second), { ...all, onlyDifferences: true }, 'position').map((row) => row.position)).toEqual([3243]);
  });
});
