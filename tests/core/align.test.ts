import { describe, expect, it } from 'vitest';
import alignmentFixtures from '../fixtures/alignments.json';
import massFixtures from '../fixtures/mass.json';
import { MAX_ALIGN_LENGTH, alignGlobal, alignLocal, type Alignment, type Scoring } from '../../src/core/align/pairwise';
import { proteinMass } from '../../src/core/translate/proteinMass';

function rescore({ a, b }: Alignment, { match, mismatch, gap }: Scoring): number {
  let total = 0;
  for (let i = 0; i < a.length; i++) total += a[i] === '-' || b[i] === '-' ? gap : a[i] === b[i] ? match : mismatch;
  return total;
}

const ungap = (s: string) => s.replaceAll('-', '');

describe('pairwise alignment scores match Biopython PairwiseAligner', () => {
  it.each(alignmentFixtures)('$a vs $b ($match/$mismatch/$gap)', (fixture) => {
    const scoring = { match: fixture.match, mismatch: fixture.mismatch, gap: fixture.gap };
    expect(alignGlobal(fixture.a, fixture.b, scoring).score).toBe(fixture.global);
    expect(alignLocal(fixture.a, fixture.b, scoring).score).toBe(fixture.local);
  });
});

describe('alignments are internally consistent', () => {
  it.each(alignmentFixtures)('$a vs $b ($match/$mismatch/$gap)', (fixture) => {
    const scoring = { match: fixture.match, mismatch: fixture.mismatch, gap: fixture.gap };

    const global = alignGlobal(fixture.a, fixture.b, scoring);
    expect(global.a).toHaveLength(global.b.length);
    expect(ungap(global.a)).toBe(fixture.a);
    expect(ungap(global.b)).toBe(fixture.b);
    expect(rescore(global, scoring)).toBe(global.score);

    const local = alignLocal(fixture.a, fixture.b, scoring);
    expect(local.a).toHaveLength(local.b.length);
    expect(ungap(local.a)).toBe(fixture.a.slice(local.aStart, local.aEnd));
    expect(ungap(local.b)).toBe(fixture.b.slice(local.bStart, local.bEnd));
    expect(rescore(local, scoring)).toBe(local.score);
  });
});

describe('alignment edge cases', () => {
  const scoring = { match: 2, mismatch: -1, gap: -2 };

  it('aligns identical sequences without gaps', () => {
    expect(alignGlobal('ACGT', 'ACGT', scoring)).toMatchObject({ score: 8, a: 'ACGT', b: 'ACGT' });
  });

  it('puts a gap where one base is missing', () => {
    const result = alignGlobal('ACGT', 'AGT', scoring);
    expect(result.score).toBe(4);
    expect(result.b).toBe('A-GT');
  });

  it('returns an empty local alignment when nothing matches', () => {
    expect(alignLocal('AAAA', 'TTTT', scoring)).toMatchObject({ score: 0, a: '', b: '' });
  });

  it('finds the shared region in a local alignment', () => {
    expect(alignLocal('CCCGTTTCCC', 'AAAGTTTAAA', scoring)).toMatchObject({ score: 8, a: 'GTTT', b: 'GTTT', aStart: 3, aEnd: 7 });
  });

  it('handles an empty sequence', () => {
    expect(alignGlobal('', 'ACG', scoring)).toMatchObject({ score: -6, a: '---', b: 'ACG' });
  });

  it('refuses sequences that are too long', () => {
    expect(() => alignGlobal('A'.repeat(MAX_ALIGN_LENGTH + 1), 'A', scoring)).toThrow(/limited to/);
  });
});

describe('protein mass matches Biopython molecular_weight', () => {
  it.each(massFixtures)('$seq', ({ seq, mass }) => {
    expect(proteinMass(seq)).toBeCloseTo(mass, 6);
  });

  it('rejects non-standard residues', () => {
    expect(() => proteinMass('MAXK')).toThrow(/"X" is not a standard amino acid/);
    expect(() => proteinMass('MA*')).toThrow(/"\*"/);
  });

  it('is 0 for an empty protein', () => {
    expect(proteinMass('')).toBe(0);
  });
});
