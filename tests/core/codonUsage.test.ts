import { describe, expect, it } from 'vitest';
import fixture from '../fixtures/codon_usage.json';
import type { GeneticCodeKey } from '../../src/core/tables/codons';
import { codonAdaptationIndex, codonUsage } from '../../src/core/translate/codonUsage';

const close = (actual: number | null, expected: number | null) => {
  if (expected === null) expect(actual).toBeNull();
  else expect(actual).toBeCloseTo(expected, 12);
};

describe('codon usage matches the Python reference (CAI: Biopython CodonAdaptationIndex.calculate)', () => {
  it.each(fixture.cases.map((c, i) => [i, c] as const))('case %i', (_, reference) => {
    const usage = codonUsage(reference.seq, reference.code as GeneticCodeKey);
    expect(usage.codons).toBe(reference.codons);
    expect(usage.ambiguous).toBe(reference.ambiguous);
    expect(usage.trailing).toBe(reference.trailing);
    expect(usage.internalStops).toEqual(reference.internalStops);
    expect(Object.fromEntries(usage.rows.map((row) => [row.codon, row.count]))).toEqual(reference.counts);
    const rscu = reference.rscu as Record<string, number | null>;
    for (const row of usage.rows) {
      close(row.rscu, rscu[row.codon]);
      expect(row.perThousand).toBeCloseTo((1000 * reference.counts[row.codon as keyof typeof reference.counts]) / reference.codons, 12);
    }
    close(usage.gc, reference.gc);
    close(usage.gc, reference.gcBiopython);
    close(usage.gc1, reference.gc1);
    close(usage.gc2, reference.gc2);
    close(usage.gc3, reference.gc3);
    close(usage.cai, reference.cai);
  });

  it('covers trailing bases, internal stops, ambiguous codons and every CAI branch', () => {
    expect(fixture.cases.some((c) => c.trailing > 0)).toBe(true);
    expect(fixture.cases.some((c) => c.internalStops.length > 0)).toBe(true);
    expect(fixture.cases.some((c) => c.ambiguous > 0)).toBe(true);
    expect(fixture.cases.some((c) => c.cai === null)).toBe(true);
    expect(fixture.cases.filter((c) => c.cai !== null).length).toBeGreaterThan(10);
  });
});

describe('codon usage', () => {
  it('reads RNA and lowercase', () => {
    expect(codonUsage('auggcuuaa').rows.find((row) => row.codon === 'GCT')!.count).toBe(1);
  });

  it('gives a CAI of 1 for preferred codons only, and none when only ATG, TGG and stops are present', () => {
    expect(codonAdaptationIndex(['CTG', 'AAA', 'GAA'])).toBe(1);
    expect(codonAdaptationIndex(['ATG', 'TGG', 'TAA'])).toBeNull();
  });

  it('leaves CAI out for codes whose codons differ from the standard code', () => {
    expect(codonUsage('ATGCTGAAATAA', 'vertebrateMito').cai).toBeNull();
    expect(codonUsage('ATGCTGAAATAA', 'bacterial').cai).toBe(1);
  });
});
