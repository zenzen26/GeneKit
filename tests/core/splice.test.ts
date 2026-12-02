import { describe, expect, it } from 'vitest';
import intronFixtures from '../fixtures/splice_introns.json';
import rangeFixtures from '../fixtures/splice_ranges.json';
import sample from '../fixtures/splice_sample.json';
import { parseRanges, removeIntrons, removeRanges } from '../../src/core/translate/splice';
import { translate } from '../../src/core/translate/translate';

describe('removing introns recovers the exons the gene was built from', () => {
  it.each(intronFixtures)('$gene', ({ gene, introns, exons, protein }) => {
    const spliced = removeIntrons(gene, introns);
    expect(spliced).toBe(exons);
    expect(translate(spliced)).toBe(protein);
  });

  it('gives the Rosalind sample protein, matching Biopython', () => {
    const spliced = removeIntrons(sample.gene, sample.introns);
    expect(spliced).toBe(sample.exons);
    expect(translate(spliced, { toStop: true })).toBe(sample.protein);
  });

  it('says which intron is missing', () => {
    expect(() => removeIntrons('ACGTACGT', ['GGGGGGGGGGGGGG'])).toThrow(/intron of 14 bases \(GGGGGGGGGGGG…\) was not found/);
  });

  it('ignores empty introns', () => {
    expect(removeIntrons('ACGT', [''])).toBe('ACGT');
  });
});

describe('removing ranges matches Python slicing', () => {
  it.each(rangeFixtures)('$ranges', ({ gene, ranges, expected }) => {
    expect(removeRanges(gene, parseRanges(ranges))).toBe(expected);
  });

  it('removes overlapping ranges once', () => {
    expect(removeRanges('ABCDEFGH', parseRanges('2-4, 3-6'))).toBe('AGH');
  });

  it('keeps the whole sequence when no ranges are given', () => {
    expect(removeRanges('ACGT', [])).toBe('ACGT');
  });

  it('rejects a range past the end', () => {
    expect(() => removeRanges('ACGT', parseRanges('2-9'))).toThrow(/Range 2-9 runs past the end of the 4-base sequence/);
  });
});

describe('parseRanges', () => {
  it('accepts -, .. and : with commas, semicolons or spaces', () => {
    expect(parseRanges('1-3, 5..7;9:10 12-12')).toEqual([
      { start: 1, end: 3 },
      { start: 5, end: 7 },
      { start: 9, end: 10 },
      { start: 12, end: 12 },
    ]);
  });

  it.each(['abc', '3', '5-', '0-4', '8-3'])('rejects %s', (text) => {
    expect(() => parseRanges(text)).toThrow(/range/i);
  });

  it('returns nothing for empty text', () => {
    expect(parseRanges('  ')).toEqual([]);
  });
});
