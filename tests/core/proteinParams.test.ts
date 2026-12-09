import { describe, expect, it } from 'vitest';
import fixture from '../fixtures/protparam.json';
import { STANDARD_AMINO_ACIDS, proteinParams } from '../../src/core/protein/params';

const KEYS = ['averageMass', 'monoisotopicMass', 'isoelectricPoint', 'extinctionReduced', 'extinctionCystines', 'gravy', 'instabilityIndex', 'aromaticity', 'helix', 'turn', 'sheet'] as const;

function expectClose(actual: number | null, expected: number | null, what: string) {
  if (expected === null) return expect(actual, what).toBeNull();
  expect(actual, what).not.toBeNull();
  expect(Math.abs(actual! - expected), what).toBeLessThanOrEqual(1e-9 * Math.max(1, Math.abs(expected)));
}

describe('protein parameters, as Biopython ProteinAnalysis', () => {
  it.each(fixture.cases.map((c) => [c.sequence.length > 30 ? `${c.sequence.slice(0, 30)}… (${c.sequence.length} aa)` : c.sequence, c] as const))('%s', (_name, c) => {
    const params = proteinParams(c.sequence);
    expect(params.length).toBe(c.sequence.length);
    for (const key of KEYS) expectClose(params[key], c[key], key);
    const counts = c.counts as Record<string, number>;
    const percent = c.percent as Record<string, number>;
    for (const letter of STANDARD_AMINO_ACIDS) {
      const row = params.composition.find((r) => r.letter === letter)!;
      expect(row.count, letter).toBe(counts[letter]);
      expectClose(row.percent, percent[letter], `${letter} %`);
    }
  });

  it('covers the cases that matter', () => {
    expect(fixture.cases.length).toBeGreaterThanOrEqual(150);
    expect(fixture.cases.filter((c) => c.averageMass === null).length).toBeGreaterThan(5);
    expect(fixture.cases.filter((c) => c.gravy === null && c.averageMass !== null).length).toBeGreaterThan(2);
    expect(Math.max(...fixture.cases.map((c) => c.sequence.length))).toBeGreaterThan(700);
  });

  it('lists letters outside the 20 amino acids after them, and leaves undefined values null', () => {
    const params = proteinParams('MKXBU');
    expect(params.nonStandard).toEqual(['B', 'U', 'X']);
    expect(params.composition.slice(20).map((r) => [r.letter, r.count])).toEqual([['B', 1], ['U', 1], ['X', 1]]);
    expect(params.averageMass).toBeNull();
    expect(params.gravy).toBeNull();
    expect(proteinParams('MKU').averageMass).not.toBeNull();
  });

  it('refuses an empty sequence and characters that are not letters', () => {
    expect(() => proteinParams('')).toThrow(/empty/);
    expect(() => proteinParams('MK*AL')).toThrow(/"\*" \(a stop inside the protein/);
    expect(() => proteinParams('MK-AL')).toThrow(/"-" is not an amino acid letter/);
  });
});
