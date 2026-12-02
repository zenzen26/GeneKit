import { describe, expect, it } from 'vitest';
import tmFixtures from '../fixtures/tm.json';
import { tmNearestNeighbor, tmWallace } from '../../src/core/stats/meltingTemp';
import { checkPrimer, longestRun } from '../../src/core/stats/primerCheck';

describe('melting temperature matches Biopython MeltingTemp', () => {
  it.each(tmFixtures)('$seq (Na $sodiumMm mM, $oligoNm nM)', ({ seq, sodiumMm, oligoNm, nn, wallace }) => {
    expect(tmNearestNeighbor(seq, { sodiumMm, oligoNm })).toBeCloseTo(nn, 9);
    expect(tmWallace(seq)).toBe(wallace);
  });

  it('uses 50 mM sodium and 25 nM oligo by default, as Biopython does', () => {
    expect(tmNearestNeighbor('ACGTACGTACGTACGTACGT')).toBeCloseTo(tmNearestNeighbor('ACGTACGTACGTACGTACGT', { sodiumMm: 50, oligoNm: 25 }), 12);
  });

  it('accepts lowercase and RNA letters', () => {
    expect(tmNearestNeighbor('acguacguacguacgu')).toBeCloseTo(tmNearestNeighbor('ACGTACGTACGTACGT'), 12);
  });

  it('rises with sodium and with oligo concentration', () => {
    const base = tmNearestNeighbor('GATTACAGATTACAGATTACA');
    expect(tmNearestNeighbor('GATTACAGATTACAGATTACA', { sodiumMm: 150 })).toBeGreaterThan(base);
    expect(tmNearestNeighbor('GATTACAGATTACAGATTACA', { oligoNm: 500 })).toBeGreaterThan(base);
  });

  it('rejects ambiguous bases, short input and bad concentrations', () => {
    expect(() => tmNearestNeighbor('ACGN')).toThrow(/Only A, C, G and T.*N/);
    expect(() => tmNearestNeighbor('A')).toThrow(/at least 2 bases/);
    expect(() => tmNearestNeighbor('ACGT', { sodiumMm: 0 })).toThrow(/Sodium/);
    expect(() => tmNearestNeighbor('ACGT', { oligoNm: -1 })).toThrow(/Oligo/);
    expect(() => tmWallace('ACGR')).toThrow(/Only A, C, G and T/);
  });
});

describe('Wallace rule', () => {
  it('is 2 degrees per A or T plus 4 per G or C', () => {
    expect(tmWallace('ATGC')).toBe(12);
    expect(tmWallace('AAAA')).toBe(8);
  });
});

describe('primer rules of thumb', () => {
  const good = 'GCTAGATCGCTAGGATCCTAGA';

  it('measures runs of identical bases', () => {
    expect(longestRun('ACGT')).toBe(1);
    expect(longestRun('ACCCGT')).toBe(3);
    expect(longestRun('')).toBe(0);
  });

  it('passes a well-formed primer', () => {
    const report = checkPrimer(good);
    expect(report.length).toBe(22);
    expect(report.checks.map((c) => [c.name, c.ok])).toEqual([
      ['Length 18 to 30', true],
      ['GC content 40% to 60%', true],
      ["3' end has 1 to 3 G or C in the last 5 bases", true],
      ['No run of 4 or more identical bases', true],
      ['Tm 50 to 65 °C', true],
    ]);
  });

  it('flags short, GC-rich, clamped, repetitive primers', () => {
    const report = checkPrimer('GGGGCCCCGG');
    const failed = report.checks.filter((c) => !c.ok).map((c) => c.name);
    expect(failed).toEqual(expect.arrayContaining(['Length 18 to 30', 'GC content 40% to 60%', "3' end has 1 to 3 G or C in the last 5 bases", 'No run of 4 or more identical bases']));
  });

  it('uses the same Tm as the melting temperature calculation', () => {
    expect(checkPrimer(good, { sodiumMm: 100 }).tm).toBeCloseTo(tmNearestNeighbor(good, { sodiumMm: 100 }), 12);
  });
});

describe('weak primer', () => {
  it('fails only the melting temperature rule for a primer that is otherwise fine', () => {
    const failed = checkPrimer('GATTACAGCTAGCTAGGCTA').checks.filter((c) => !c.ok).map((c) => c.name);
    expect(failed).toEqual(['Tm 50 to 65 °C']);
  });
});
