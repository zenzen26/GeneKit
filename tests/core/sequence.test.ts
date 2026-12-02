import { describe, expect, it } from 'vitest';
import dna from '../fixtures/dna.json';
import rna from '../fixtures/rna.json';
import gc from '../fixtures/gc.json';
import { backTranscribe, complement, reverseComplement, transcribe } from '../../src/core/sequence/strand';
import { baseCounts, gcContent } from '../../src/core/sequence/composition';
import { cleanSequence, detectType, invalidCharacters } from '../../src/core/sequence/clean';

describe('strand operations match Biopython', () => {
  it.each(dna)('DNA $seq', ({ seq, complement: c, reverse_complement: rc, transcribe: t }) => {
    expect(complement(seq)).toBe(c);
    expect(reverseComplement(seq)).toBe(rc);
    expect(transcribe(seq)).toBe(t);
  });

  it.each(rna)('RNA $seq', ({ seq, complement: c, reverse_complement: rc, back_transcribe: bt }) => {
    expect(complement(seq, 'rna')).toBe(c);
    expect(reverseComplement(seq, 'rna')).toBe(rc);
    expect(backTranscribe(seq)).toBe(bt);
  });

  it('auto-detects RNA only when the sequence contains U', () => {
    expect(complement('ACGU')).toBe('UGCA');
    expect(complement('ACGA')).toBe('TGCT');
    expect(complement('ACGA', 'rna')).toBe('UGCU');
  });

  it('keeps case', () => {
    expect(reverseComplement('aCgT')).toBe('AcGt');
  });

  it('rejects a sequence mixing T and U', () => {
    expect(() => complement('ACGTU')).toThrow(/mixes T and U/);
  });
});

describe('GC content matches Biopython gc_fraction', () => {
  it.each(gc)('$seq', ({ seq, gc: expected }) => {
    expect(gcContent(seq)).toBeCloseTo(expected, 12);
  });

  it('is 0 for an empty sequence', () => {
    expect(gcContent('')).toBe(0);
  });
});

describe('baseCounts', () => {
  it('counts each character, sorted', () => {
    expect([...baseCounts('GATTACA')]).toEqual([['A', 3], ['C', 1], ['G', 1], ['T', 2]]);
  });
});

describe('cleanSequence', () => {
  it('strips whitespace and digits and uppercases', () => {
    expect(cleanSequence('1 acg t\n 61 ggc')).toBe('ACGTGGC');
  });
});

describe('detectType', () => {
  it.each([
    ['ACGTACGT', 'dna'],
    ['ACGUACGU', 'rna'],
    ['MKTAYIAKQR', 'protein'],
    ['ACGTU', 'unknown'],
    ['', 'unknown'],
    ['12??', 'unknown'],
  ])('%s → %s', (seq, expected) => {
    expect(detectType(seq)).toBe(expected);
  });
});

describe('invalidCharacters', () => {
  it('flags U in DNA and T in RNA', () => {
    expect(invalidCharacters('ACGU', 'dna')).toEqual(['U']);
    expect(invalidCharacters('ACGT', 'rna')).toEqual(['T']);
  });

  it('flags characters outside the alphabet', () => {
    expect(invalidCharacters('MK1J', 'protein')).toEqual(['1', 'J']);
  });
});
