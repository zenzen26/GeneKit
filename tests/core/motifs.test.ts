import { describe, expect, it } from 'vitest';
import motifFixtures from '../fixtures/motifs.json';
import palindromeFixtures from '../fixtures/palindromes.json';
import restrictionFixtures from '../fixtures/restriction.json';
import restrictionTable from '../fixtures/restriction_table.json';
import kmerFixtures from '../fixtures/kmers.json';
import { findMotif, iupacToRegex } from '../../src/core/motifs/findMotif';
import { reversePalindromes } from '../../src/core/motifs/palindromes';
import { findRestrictionSites } from '../../src/core/motifs/restriction';
import { kmerCounts } from '../../src/core/motifs/kmers';
import { ENZYMES } from '../../src/core/tables/enzymes';

describe('motif search matches Biopython nt_search', () => {
  it.each(motifFixtures)('$seq', ({ seq, hits }) => {
    for (const [pattern, { forward, reverse }] of Object.entries(hits)) {
      const found = findMotif(seq, pattern, { bothStrands: true });
      expect(found.filter((h) => h.strand === '+').map((h) => h.start - 1)).toEqual(forward);
      const reverseStarts = found
        .filter((h) => h.strand === '-')
        .map((h) => seq.length - h.end)
        .sort((a, b) => a - b);
      expect(reverseStarts).toEqual(reverse);
    }
  });

  it('finds overlapping hits', () => {
    expect(findMotif('AAAAA', 'AA').map((h) => h.start)).toEqual([1, 2, 3, 4]);
  });

  it('reports 1-based inclusive coordinates and the matched text', () => {
    expect(findMotif('TTGAATTCAA', 'RAATTY')).toEqual([{ start: 3, end: 8, strand: '+', match: 'GAATTC' }]);
  });

  it('gives reverse-strand hits in forward coordinates', () => {
    expect(findMotif('AAAGGGTTT', 'CCC')).toEqual([]);
    expect(findMotif('AAAGGGTTT', 'CCC', { bothStrands: true })).toEqual([{ start: 4, end: 6, strand: '-', match: 'CCC' }]);
    expect(findMotif('CCCGAATTCCC', 'GGG', { bothStrands: true }).map((h) => [h.start, h.end, h.strand])).toEqual([
      [1, 3, '-'],
      [9, 11, '-'],
    ]);
  });

  it('treats U as T and is case-insensitive', () => {
    expect(findMotif('acguacgu', 'ACGU')).toHaveLength(2);
  });

  it('rejects characters that are not IUPAC codes', () => {
    expect(() => iupacToRegex('GAXTC')).toThrow(/"X" is not a nucleotide/);
    expect(() => iupacToRegex('')).toThrow(/Enter a motif/);
  });
});

describe('reverse palindromes match a Biopython brute-force search', () => {
  it.each(palindromeFixtures)('$seq', ({ seq, found }) => {
    expect(reversePalindromes(seq).map((p) => [p.start, p.length])).toEqual(found);
  });

  it('returns the palindromic sequence', () => {
    expect(reversePalindromes('TGCATG', 4, 6)).toEqual([
      { start: 1, length: 4, sequence: 'TGCA' },
      { start: 3, length: 4, sequence: 'CATG' },
    ]);
  });

  it('never treats ambiguity codes as palindromic', () => {
    expect(reversePalindromes('NNNN')).toEqual([]);
  });
});

describe('restriction table', () => {
  it('matches the sites and cut offsets Biopython reports', () => {
    expect(ENZYMES.map(({ name, site, cut }) => [name, { site, cut }])).toEqual(Object.entries(restrictionTable));
  });
});

describe('restriction sites match Biopython Bio.Restriction', () => {
  it.each(restrictionFixtures)('$seq', ({ seq, sites }) => {
    const found = findRestrictionSites(seq);
    const grouped: Record<string, number[]> = {};
    for (const { enzyme, position } of found) (grouped[enzyme] ??= []).push(position);
    for (const positions of Object.values(grouped)) positions.sort((a, b) => a - b);
    expect(grouped).toEqual(sites);
  });
});

describe('k-mer counts match a Python Counter', () => {
  it.each(kmerFixtures)('k=$k $seq', ({ seq, k, counts }) => {
    expect(kmerCounts(seq, k)).toEqual(counts);
  });

  it('is empty when k is longer than the sequence', () => {
    expect(kmerCounts('ACG', 4)).toEqual([]);
  });

  it('rejects an invalid k', () => {
    expect(() => kmerCounts('ACGT', 0)).toThrow(/at least 1/);
    expect(() => kmerCounts('ACGT', 1.5)).toThrow(/whole number/);
  });
});
