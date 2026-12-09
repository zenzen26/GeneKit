import { describe, expect, it } from 'vitest';
import fixture from '../fixtures/hwe.json';
import { chiSquareSf1, hweExact, hweTest, parseGenotypeCounts } from '../../src/core/genetics/hweTest';
import { getTool } from '../../src/tools/registry';
import { runTool } from '../../src/tools/types';

const relative = (actual: number, expected: number) => Math.abs(actual - expected) / Math.max(Math.abs(expected), 1e-300);

describe('Hardy-Weinberg test, against SciPy and Python ports of Wigginton et al. (2005)', () => {
  it.each(fixture.cases.map((c) => [`AA ${c.AA}, Aa ${c.Aa}, aa ${c.aa}`, c] as const))('%s', (_name, c) => {
    const result = hweTest(c);
    expect(relative(result.exactP, c.exactP)).toBeLessThan(1e-12);
    expect(relative(result.exactP, c.exactIntegerP)).toBeLessThan(1e-9);
    if (c.chiSquare === undefined) {
      expect(result.chiSquare).toBeUndefined();
    } else {
      expect(relative(result.chiSquare!.statistic, c.chiSquare)).toBeLessThan(1e-12);
      expect(relative(result.chiSquare!.p, c.chiSquareP!)).toBeLessThan(1e-12);
    }
  });

  it('gives the published values for the MN blood group data (HardyWeinberg R package vignette)', () => {
    const result = hweTest({ AA: 298, Aa: 489, aa: 213 });
    expect(result.chiSquare!.statistic).toBeCloseTo(0.2214896, 7);
    expect(result.chiSquare!.p).toBeCloseTo(0.6379073, 7);
    expect(result.exactP).toBeCloseTo(0.6556635, 7);
  });

  it('has a chi-square tail that matches known values', () => {
    expect(chiSquareSf1(3.841458820694124)).toBeCloseTo(0.05, 14);
    expect(chiSquareSf1(0)).toBe(1);
    expect(hweExact(0, 0, 10)).toBe(1);
  });
});

describe('reading genotype counts', () => {
  it('takes labels in any order, or three bare numbers', () => {
    const expected = { AA: 298, Aa: 489, aa: 213 };
    expect(parseGenotypeCounts('AA 298, Aa 489, aa 213')).toEqual(expected);
    expect(parseGenotypeCounts('aa=213; AA: 298\nAa 489')).toEqual(expected);
    expect(parseGenotypeCounts(' 298\t489\n213 ')).toEqual(expected);
  });

  it('explains what is wrong', () => {
    expect(() => parseGenotypeCounts('')).toThrow(/Enter three genotype counts/);
    expect(() => parseGenotypeCounts('1 2')).toThrow(/Found 2 numbers, not 3/);
    expect(() => parseGenotypeCounts('AA 1, AA 2, aa 3')).toThrow(/AA is given twice/);
    expect(() => parseGenotypeCounts('AA 1, Ab 2, aa 3')).toThrow(/"Ab" is not a genotype label/);
    expect(() => parseGenotypeCounts('AA 1.5, Aa 2, aa 3')).toThrow(/"1.5" is not a whole number/);
    expect(() => hweTest({ AA: 0, Aa: 0, aa: 0 })).toThrow(/add up to 0/);
  });
});

describe('hwe-test tool', () => {
  const run = (input: string) => runTool(getTool('hwe-test')!, input);

  it('reports frequencies, expected counts and both tests', () => {
    expect(run('AA 298, Aa 489, aa 213')).toBe(
      [
        'People: 1,000',
        'Allele frequencies: A (p) = 0.5425, a (q) = 0.4575',
        '',
        'Genotype  Observed    Expected',
        'AA             298      294.31',
        'Aa             489      496.39',
        'aa             213      209.31',
        '',
        'Heterozygosity: observed 0.4890, expected 0.4964',
        'Chi-square test (1 df): chi-square = 0.2215, p = 0.6379',
        'Exact test (Wigginton et al. 2005): p = 0.6557',
        '',
        'No significant departure from Hardy-Weinberg equilibrium (exact p ≥ 0.05).',
      ].join('\n'),
    );
  });

  it('flags small expected counts, a missing allele and a departure', () => {
    expect(run('9 3 4')).toContain('Some expected counts are below 5');
    expect(run('9 3 4')).toContain('with fewer heterozygotes than expected');
    expect(run('10 0 0')).toContain('Chi-square test: not possible, because only one allele is present.');
    expect(run('100 0 100')).toContain('Exact test (Wigginton et al. 2005): p = 8.80e-61');
  });
});
