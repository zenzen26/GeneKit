import { describe, expect, it } from 'vitest';
import fixtures from '../fixtures/motif_approx.json';
import motifFixtures from '../fixtures/motifs.json';
import { findMotifApprox } from '../../src/core/motifs/approxMotif';
import { findMotif } from '../../src/core/motifs/findMotif';

describe('mismatch-tolerant motif search matches a Biopython IUPAC brute force', () => {
  it.each(fixtures)('$seq', ({ seq, hits }) => {
    for (const [pattern, { forward, reverse }] of Object.entries(hits)) {
      for (const limit of [0, 1, 2, 3]) {
        const found = findMotifApprox(seq, pattern, limit, { bothStrands: true });
        const forwardHits = found.filter((h) => h.strand === '+').map((h) => [h.start - 1, h.mismatches]);
        expect(forwardHits, `${pattern} k=${limit}`).toEqual(forward.filter(([, m]) => m <= limit));

        const reverseHits = found
          .filter((h) => h.strand === '-')
          .map((h) => [seq.length - h.end, h.mismatches])
          .sort((a, b) => a[0] - b[0]);
        expect(reverseHits, `${pattern} k=${limit} reverse`).toEqual(reverse.filter(([, m]) => m <= limit));
      }
    }
  });
});

describe('with no mismatches it agrees with the exact search', () => {
  it.each(motifFixtures.slice(0, 20))('$seq', ({ seq, hits }) => {
    for (const pattern of Object.keys(hits)) {
      const approx = findMotifApprox(seq, pattern, 0, { bothStrands: true }).map((h) => [h.start, h.end, h.strand, h.match]);
      const exact = findMotif(seq, pattern, { bothStrands: true }).map((h) => [h.start, h.end, h.strand, h.match]);
      expect(approx).toEqual(exact);
    }
  });
});

describe('approximate search details', () => {
  it('reports the number of mismatches and the matched text', () => {
    expect(findMotifApprox('AAGAGTTCAA', 'GAATTC', 1)).toEqual([{ start: 3, end: 8, strand: '+', match: 'GAGTTC', mismatches: 1 }]);
  });

  it('finds more hits as the allowance grows', () => {
    const counts = [0, 1, 2, 3].map((k) => findMotifApprox('ACGTTGCAAGCTTGAC', 'AGCT', k).length);
    expect(counts).toEqual([...counts].sort((a, b) => a - b));
    expect(counts[3]).toBeGreaterThan(counts[0]);
  });

  it('counts an ambiguous base in the sequence as a mismatch', () => {
    expect(findMotifApprox('GANTC', 'GAATC', 0)).toEqual([]);
    expect(findMotifApprox('GANTC', 'GAATC', 1)).toHaveLength(1);
  });

  it('returns nothing when the motif is longer than the sequence', () => {
    expect(findMotifApprox('AC', 'ACGT', 3)).toEqual([]);
  });

  it('rejects bad patterns and allowances', () => {
    expect(() => findMotifApprox('ACGT', 'AXG', 0)).toThrow(/"X" is not a nucleotide/);
    expect(() => findMotifApprox('ACGT', '', 0)).toThrow(/Enter a motif/);
    expect(() => findMotifApprox('ACGT', 'AC', -1)).toThrow(/whole number/);
    expect(() => findMotifApprox('ACGT', 'AC', 1.5)).toThrow(/whole number/);
  });
});
