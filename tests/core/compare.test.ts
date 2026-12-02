import { describe, expect, it } from 'vitest';
import hammingFixtures from '../fixtures/hamming.json';
import tstvFixtures from '../fixtures/tstv.json';
import profileFixtures from '../fixtures/profile.json';
import { hammingDistance, substitutionCounts } from '../../src/core/stats/compare';
import { profileMatrix } from '../../src/core/stats/profile';

describe('Hamming distance matches Biopython DistanceCalculator', () => {
  it.each(hammingFixtures)('$a vs $b', ({ a, b, distance, proportion, positions }) => {
    const result = hammingDistance(a, b);
    expect(result.distance).toBe(distance);
    expect(result.distance / a.length).toBeCloseTo(proportion, 12);
    expect(result.positions).toEqual(positions);
  });

  it('rejects sequences of different length', () => {
    expect(() => hammingDistance('ACGT', 'ACG')).toThrow(/equal length.*4 and 3/);
  });

  it('is zero for an empty pair', () => {
    expect(hammingDistance('', '').distance).toBe(0);
  });
});

describe('transition and transversion counts', () => {
  it.each(tstvFixtures)('$a vs $b', ({ a, b, transitions, transversions }) => {
    const result = substitutionCounts(a, b);
    expect(result.transitions).toBe(transitions);
    expect(result.transversions).toBe(transversions);
    expect(result.ratio).toBe(transversions === 0 ? null : transitions / transversions);
  });

  it('ignores ambiguous bases and treats U as T', () => {
    expect(substitutionCounts('ACGU', 'ACGT')).toEqual({ transitions: 0, transversions: 0, ratio: null });
    expect(substitutionCounts('ANG', 'AAG')).toEqual({ transitions: 0, transversions: 0, ratio: null });
  });

  it('classifies A↔G and C↔T as transitions', () => {
    expect(substitutionCounts('AGCT', 'GATC')).toMatchObject({ transitions: 4, transversions: 0 });
    expect(substitutionCounts('AC', 'CA')).toMatchObject({ transitions: 0, transversions: 2 });
  });

  it('rejects sequences of different length', () => {
    expect(() => substitutionCounts('AC', 'ACG')).toThrow(/equal length/);
  });
});

describe('profile matrix and consensus match Biopython motifs', () => {
  it.each(profileFixtures)('$seqs', ({ seqs, counts, consensus }) => {
    const result = profileMatrix(seqs);
    expect(result.counts).toEqual(counts);
    expect(result.consensus).toBe(consensus);
  });

  it('breaks ties in alphabetical order', () => {
    expect(profileMatrix(['AC', 'CA']).consensus).toBe('AA');
  });

  it('needs two or more sequences of equal length', () => {
    expect(() => profileMatrix(['ACGT'])).toThrow(/at least two/);
    expect(() => profileMatrix(['ACGT', 'ACG'])).toThrow(/same length.*number 2 has 3/);
  });
});
