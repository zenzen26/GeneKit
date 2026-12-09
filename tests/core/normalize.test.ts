import { describe, expect, it } from 'vitest';
import { RCRS_SEQUENCE } from '../../src/core/mtdna/annotate';
import { normalizeAllele, type Allele } from '../../src/core/mtdna/normalize';

const apply = ({ position, ref, alt }: Allele) => RCRS_SEQUENCE.slice(0, position - 1) + alt + RCRS_SEQUENCE.slice(position - 1 + ref.length);

/** The leftmost position of a left-anchored indel of the same size that gives the same sequence. */
function leftmostEquivalent(allele: Allele): number {
  const target = apply(allele);
  const inserted = allele.alt.length - allele.ref.length;
  // mtDNA repeats are short, so the leftmost equivalent is within 60 bases; checking the whole genome is needlessly slow.
  for (let position = Math.max(1, allele.position - 60); position <= allele.position; position++) {
    const anchor = RCRS_SEQUENCE[position - 1];
    const candidate =
      inserted > 0
        ? { position, ref: anchor, alt: anchor + target.slice(position, position + inserted) }
        : { position, ref: RCRS_SEQUENCE.slice(position - 1, position - inserted), alt: anchor };
    if (apply(candidate) === target) return position;
  }
  return allele.position;
}

describe('indel normalisation against the rCRS', () => {
  it('leaves SNVs, substitutions and non-rCRS REFs alone', () => {
    expect(normalizeAllele({ position: 3243, ref: 'A', alt: 'G' })).toEqual({ position: 3243, ref: 'A', alt: 'G' });
    expect(normalizeAllele({ position: 100, ref: 'GG', alt: 'TT' })).toEqual({ position: 100, ref: 'GG', alt: 'TT' });
    expect(normalizeAllele({ position: 303, ref: 'G', alt: 'GC' })).toEqual({ position: 303, ref: 'G', alt: 'GC' });
  });

  it('gives one form for a C inserted anywhere in the 303–309 poly-C tract', () => {
    const forms = [];
    for (let position = 303; position <= 309; position++) {
      const base = RCRS_SEQUENCE[position - 1];
      forms.push(normalizeAllele({ position, ref: base, alt: `${base}C` }));
    }
    expect(new Set(forms.map((form) => JSON.stringify(form))).size).toBe(1);
    expect(apply(forms[0])).toBe(apply({ position: 309, ref: 'C', alt: 'CC' }));
  });

  it('keeps the sequence and moves every indel to its leftmost position, across the genome', () => {
    let seed = 99;
    const random = (n: number) => (seed = (seed * 1664525 + 1013904223) >>> 0) % n;
    for (let trial = 0; trial < 400; trial++) {
      const position = 2 + random(16560);
      const size = 1 + random(4);
      const anchor = RCRS_SEQUENCE[position - 1];
      const allele = random(2)
        ? { position, ref: anchor, alt: anchor + RCRS_SEQUENCE.slice(position, position + size) }
        : { position, ref: RCRS_SEQUENCE.slice(position - 1, position + size), alt: anchor };
      if (allele.ref.includes('N') || allele.alt.includes('N')) continue;
      const normalized = normalizeAllele(allele);
      expect(apply(normalized), `${JSON.stringify(allele)}`).toBe(apply(allele));
      expect(normalized.position, `${JSON.stringify(allele)}`).toBe(leftmostEquivalent(allele));
    }
  });
});
