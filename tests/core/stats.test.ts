import { describe, expect, it } from 'vitest';
import scanFastq from '../fixtures/scan_fastq.json';
import scanFasta from '../fixtures/scan_fasta.json';
import { parseFastq } from '../../src/core/parse/fastq';
import { MAX_QUALITY_POSITIONS, createFastqStats, detectEncoding } from '../../src/core/stats/fastqStats';
import { createFastaStats } from '../../src/core/stats/fastaStats';
import { n50 } from '../../src/core/stats/lengths';
import { compensatedSum } from '../../src/core/stats/sum';

function fastqStatsOf(text: string) {
  const stats = createFastqStats();
  for (const record of parseFastq(text)) stats.add(record);
  return stats.result();
}

function fastaStatsOf(text: string) {
  const stats = createFastaStats();
  for (const line of text.split(/\r?\n/)) stats.pushLine(line);
  return stats.result();
}

describe('FASTQ statistics match Biopython', () => {
  it.each(scanFastq)('$name', ({ text, expected, encoding }) => {
    const stats = fastqStatsOf(text);
    expect(stats.reads).toBe(expected.reads);
    expect(stats.bases).toBe(expected.bases);
    expect(stats.minLength).toBe(expected.minLength);
    expect(stats.maxLength).toBe(expected.maxLength);
    expect(stats.meanLength).toBeCloseTo(expected.meanLength, 9);
    expect(stats.n50).toBe(expected.n50);
    expect(stats.gcFraction).toBeCloseTo(expected.gcFraction, 9);
    expect(stats.nBases).toBe(expected.nBases);
    expect(stats.invalidBases).toBe(0);
    expect(stats.badQualityChars).toBe(0);
    expect(stats.q20Fraction).toBeCloseTo(expected.q20Fraction, 9);
    expect(stats.q30Fraction).toBeCloseTo(expected.q30Fraction, 9);
    if (encoding === 'phred64') expect(stats.encoding).toBe('phred64');
    else expect(['phred33', 'ambiguous']).toContain(stats.encoding);

    const tracked = expected.meanQualityByPosition.slice(0, MAX_QUALITY_POSITIONS);
    expect(stats.meanQualityByPosition).toHaveLength(tracked.length);
    stats.meanQualityByPosition.forEach((value, i) => expect(value).toBeCloseTo(tracked[i], 9));
    expect(stats.positionsCapped).toBe(expected.maxLength > MAX_QUALITY_POSITIONS);
  });

  it('builds a length histogram that sums to the read count', () => {
    const { text, expected } = scanFastq[1];
    const histogram = fastqStatsOf(text).lengthHistogram;
    expect(histogram.reduce((sum, [, count]) => sum + count, 0)).toBe(expected.reads);
    expect(histogram.map(([length]) => length)).toEqual([...histogram.map(([length]) => length)].sort((a, b) => a - b));
  });

  it('counts invalid bases and bad quality characters without failing', () => {
    const stats = fastqStatsOf('@r\nACXGU\n+\nII I#\n');
    expect(stats.invalidBases).toBe(2);
    expect(stats.badQualityChars).toBe(1);
  });

  it('reports zeros for no reads', () => {
    expect(fastqStatsOf('')).toMatchObject({ reads: 0, bases: 0, minLength: 0, meanLength: 0, n50: 0, encoding: 'ambiguous', meanQualityByPosition: [] });
  });
});

describe('detectEncoding', () => {
  it.each([
    [33, 74, 'phred33'],
    [35, 105, 'phred33'],
    [66, 105, 'phred64'],
    [64, 74, 'ambiguous'],
    [59, 70, 'ambiguous'],
  ] as const)('min %i, max %i → %s', (min, max, expected) => {
    expect(detectEncoding(min, max)).toBe(expected);
  });
});

describe('FASTA statistics match Biopython', () => {
  it.each(scanFasta)('$name', ({ text, expected, kind }) => {
    const stats = fastaStatsOf(text);
    expect(stats.sequences).toBe(expected.sequences);
    expect(stats.totalLength).toBe(expected.totalLength);
    expect(stats.minLength).toBe(expected.minLength);
    expect(stats.maxLength).toBe(expected.maxLength);
    expect(stats.meanLength).toBeCloseTo(expected.meanLength, 9);
    expect(stats.n50).toBe(expected.n50);
    expect(stats.nBases).toBe(expected.nBases);
    expect(stats.kind).toBe(kind);
    if (expected.gcFraction === null) expect(stats.gcFraction).toBeNull();
    else expect(stats.gcFraction).toBeCloseTo(expected.gcFraction, 9);
  });

  it('ignores text before the first header and blank lines', () => {
    expect(fastaStatsOf('junk\n\n>a\nAC\n\nGT\n')).toMatchObject({ sequences: 1, totalLength: 4 });
  });

  it('handles CRLF and no trailing newline', () => {
    expect(fastaStatsOf('>a\r\nACGT\r\n>b\r\nAC')).toMatchObject({ sequences: 2, totalLength: 6 });
  });

  it('counts records with no sequence', () => {
    expect(fastaStatsOf('>a\n>b\nAC\n')).toMatchObject({ sequences: 2, minLength: 0, totalLength: 2 });
  });

  it('reports an empty file', () => {
    expect(fastaStatsOf('')).toMatchObject({ sequences: 0, kind: 'empty', gcFraction: null });
  });
});

describe('n50', () => {
  it('matches the textbook example', () => {
    expect(n50(new Map([2, 3, 4, 5, 6, 7, 8, 9, 10].map((length) => [length, 1])))).toBe(8);
  });

  it('weights by total bases, not by count', () => {
    expect(n50(new Map([[100, 1], [10, 5]]))).toBe(100);
  });

  it('is 0 when empty', () => {
    expect(n50(new Map())).toBe(0);
  });
});

describe('compensatedSum', () => {
  it('rounds like Python 3.12+ sum(), not like a plain loop', () => {
    expect(compensatedSum(Array(10).fill(0.1))).toBe(1);
    expect(compensatedSum([1e100, 1, -1e100])).toBe(1);
    expect(compensatedSum([])).toBe(0);
  });
});
