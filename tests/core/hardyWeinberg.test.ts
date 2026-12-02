import { describe, expect, it } from 'vitest';
import { hardyWeinberg, parseFrequency } from '../../src/core/genetics/hardyWeinberg';

describe('Hardy-Weinberg', () => {
  it('gives the textbook cystic fibrosis numbers for 1 affected in 2,500', () => {
    const result = hardyWeinberg('affected', 1 / 2500);
    expect(result.q).toBeCloseTo(0.02, 12);
    expect(result.p).toBeCloseTo(0.98, 12);
    expect(result.carriers).toBeCloseTo(0.0392, 12);
    expect(result.unaffected).toBeCloseTo(0.9604, 12);
  });

  it('starts from an allele frequency or a carrier frequency', () => {
    expect(hardyWeinberg('allele', 0.02).affected).toBeCloseTo(0.0004, 12);
    expect(hardyWeinberg('carrier', 0.0392).q).toBeCloseTo(0.02, 10);
    expect(hardyWeinberg('carrier', 1 / 25).affected).toBeCloseTo(0.000416, 5);
  });

  it.each([0.0001, 0.01, 0.1, 0.3, 0.5, 0.9])('is self-consistent for an allele frequency of %s', (q) => {
    const result = hardyWeinberg('allele', q);
    expect(result.p + result.q).toBeCloseTo(1, 12);
    expect(result.unaffected + result.carriers + result.affected).toBeCloseTo(1, 12);
    if (q <= 0.5) {
      expect(hardyWeinberg('carrier', result.carriers).q).toBeCloseTo(q, 9);
      expect(hardyWeinberg('affected', result.affected).q).toBeCloseTo(q, 9);
    }
  });

  it('peaks at a carrier frequency of one half', () => {
    expect(hardyWeinberg('carrier', 0.5).q).toBeCloseTo(0.5, 12);
  });

  it('rejects impossible values', () => {
    expect(() => hardyWeinberg('carrier', 0.6)).toThrow(/carrier frequency must be above 0 and at most 0.5/);
    expect(() => hardyWeinberg('affected', 0)).toThrow(/above 0/);
    expect(() => hardyWeinberg('allele', 1.5)).toThrow(/at most 1/);
    expect(() => hardyWeinberg('allele', Number.NaN)).toThrow(/above 0/);
  });
});

describe('parseFrequency', () => {
  it.each([
    ['0.0004', 0.0004],
    ['1/2500', 0.0004],
    ['1 / 2,500', 0.0004],
    ['1 in 2500', 0.0004],
    ['1:2500', 0.0004],
    ['0.04%', 0.0004],
    ['4e-4', 0.0004],
    [' 25% ', 0.25],
  ])('reads %j as %d', (text, expected) => {
    expect(parseFrequency(text)).toBeCloseTo(expected, 12);
  });

  it('explains what it could not read', () => {
    expect(() => parseFrequency('')).toThrow(/Enter a frequency/);
    expect(() => parseFrequency('rare')).toThrow(/"rare" is not a frequency/);
    expect(() => parseFrequency('1/0')).toThrow(/cannot be 0/);
  });
});
