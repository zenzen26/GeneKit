import { describe, expect, it } from 'vitest';
import sixFrameFixtures from '../fixtures/six_frame.json';
import orfFixtures from '../fixtures/orfs.json';
import { sixFrame } from '../../src/core/translate/sixFrame';
import { findOrfs } from '../../src/core/translate/orfs';

describe('six-frame translation matches Biopython', () => {
  it.each(sixFrameFixtures)('$seq', ({ seq, frames }) => {
    expect(sixFrame(seq).map((f) => ({ frame: f.frame, standard: f.protein }))).toEqual(
      frames.map(({ frame, standard }) => ({ frame, standard })),
    );
    expect(sixFrame(seq, 'vertebrateMito').map((f) => f.protein)).toEqual(frames.map((f) => f.mito));
  });
});

describe('ORF finder matches the Biopython-translation reference', () => {
  it.each(orfFixtures)('minLength $minLength: $seq', ({ seq, minLength, orfs }) => {
    expect(findOrfs(seq, { minLength })).toEqual(orfs);
  });

  it('finds a simple forward ORF with coordinates', () => {
    const forward = findOrfs('CCATGAAATAGCC', { minLength: 1 }).filter((o) => o.strand === '+');
    expect(forward).toEqual([{ strand: '+', frame: 3, start: 3, end: 11, protein: 'MK', hasStop: true }]);
  });

  it('maps reverse-strand ORFs to forward coordinates', () => {
    const reverse = findOrfs('GGCTATTTCATGGCC', { minLength: 1 }).filter((o) => o.strand === '-');
    expect(reverse).toEqual([{ strand: '-', frame: 2, start: 3, end: 11, protein: 'MK', hasStop: true }]);
  });

  it('reports an ORF that runs off the end without a stop', () => {
    expect(findOrfs('ATGAAACCC', { minLength: 1 })).toEqual([
      { strand: '+', frame: 1, start: 1, end: 9, protein: 'MKP', hasStop: false },
    ]);
  });

  it('honours the minimum length', () => {
    expect(findOrfs('ATGAAATAA', { minLength: 3 })).toEqual([]);
    expect(findOrfs('ATGAAATAA', { minLength: 2 })).toHaveLength(1);
  });

  it('supports alternative mitochondrial start codons', () => {
    expect(findOrfs('ATTAAATAA', { minLength: 1, code: 'vertebrateMito' })).toEqual([]);
    expect(findOrfs('ATTAAATAA', { minLength: 1, code: 'vertebrateMito', alternativeStarts: true })[0]).toMatchObject({
      strand: '+',
      protein: 'MK',
    });
  });

  it('finds GTG-start ORFs with the bacterial code (table 11) and alternative starts', () => {
    expect(findOrfs('GTGAAAGGTTAA', { minLength: 1, code: 'bacterial' })).toEqual([]);
    expect(findOrfs('GTGAAAGGTTAA', { minLength: 1, code: 'bacterial', alternativeStarts: true })).toEqual([
      { strand: '+', frame: 1, start: 1, end: 12, protein: 'MKG', hasStop: true },
    ]);
  });

  it('accepts RNA', () => {
    expect(findOrfs('AUGAAAUAA', { minLength: 1 })[0].protein).toBe('MK');
  });
});
