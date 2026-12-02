import { describe, expect, it } from 'vitest';
import fixtures from '../fixtures/semiglobal.json';
import { alignGlobal, alignSemiGlobal, type Alignment, type Scoring } from '../../src/core/align/pairwise';

const ungap = (s: string) => s.replaceAll('-', '');

function rescore({ a, b }: Alignment, { match, mismatch, gap }: Scoring, overhang: 'a' | 'b' | 'both'): number {
  const kind = (i: number) => (a[i] === '-' ? 'gapInA' : b[i] === '-' ? 'gapInB' : 'match');
  const free = new Set<number>();
  for (const [from, step] of [[0, 1], [a.length - 1, -1]] as const) {
    const first = kind(from);
    if (a.length === 0 || first === 'match') continue;
    for (let i = from; i >= 0 && i < a.length && kind(i) === first; i += step) free.add(i);
  }
  let total = 0;
  for (let i = 0; i < a.length; i++) {
    if (kind(i) === 'match') total += a[i] === b[i] ? match : mismatch;
    else if (!(free.has(i) && ((kind(i) === 'gapInB' && overhang !== 'b') || (kind(i) === 'gapInA' && overhang !== 'a')))) total += gap;
  }
  return total;
}

describe('semiglobal alignment scores match Biopython PairwiseAligner with free end gaps', () => {
  it.each(fixtures)('$overhang: $a vs $b ($match/$mismatch/$gap)', ({ a, b, overhang, match, mismatch, gap, score }) => {
    const scoring = { match, mismatch, gap };
    const result = alignSemiGlobal(a, b, scoring, overhang as 'a' | 'b' | 'both');
    expect(result.score).toBe(score);
    expect(result.a).toHaveLength(result.b.length);
    expect(ungap(result.a)).toBe(a);
    expect(ungap(result.b)).toBe(b);
    expect(rescore(result, scoring, overhang as 'a' | 'b' | 'both')).toBe(score);
  });
});

describe('semiglobal edge cases', () => {
  const scoring = { match: 2, mismatch: -1, gap: -2 };

  it('fits a short sequence inside a long one without penalising the overhang', () => {
    const result = alignSemiGlobal('TTTACGTTT', 'ACG', scoring, 'a');
    expect(result).toMatchObject({ score: 6, a: 'TTTACGTTT', b: '---ACG---' });
    expect(alignGlobal('TTTACGTTT', 'ACG', scoring).score).toBe(-6);
  });

  it('works the other way round when the second sequence is the long one', () => {
    expect(alignSemiGlobal('ACG', 'TTTACGTTT', scoring, 'b')).toMatchObject({ score: 6, a: '---ACG---', b: 'TTTACGTTT' });
  });

  it('charges for the overhang of the sequence that is not free', () => {
    expect(alignSemiGlobal('TTTACGTTT', 'ACG', scoring, 'b').score).toBe(-6);
  });

  it('lets two reads overlap end to end', () => {
    const result = alignSemiGlobal('AAAACGTACGT', 'ACGTACGTTTT', scoring, 'both');
    expect(result.score).toBe(16);
    expect(result.a).toBe('AAAACGTACGT---');
    expect(result.b).toBe('---ACGTACGTTTT');
  });

  it('is never worse than a global alignment', () => {
    const a = 'ACGTTGCA';
    const b = 'TGCAAAAA';
    expect(alignSemiGlobal(a, b, scoring, 'both').score).toBeGreaterThanOrEqual(alignGlobal(a, b, scoring).score);
  });

  it('handles an empty sequence', () => {
    expect(alignSemiGlobal('', 'ACG', scoring, 'both')).toMatchObject({ score: 0, a: '---', b: 'ACG' });
  });
});
