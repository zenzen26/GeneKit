import { describe, expect, it } from 'vitest';
import fixture from '../fixtures/pcr.json';
import { findPrimerSites, findProducts } from '../../src/core/pcr/insilicoPcr';
import { complementarity, longestHairpin } from '../../src/core/pcr/complementarity';
import { tmNearestNeighbor } from '../../src/core/stats/meltingTemp';
import { bufferFrom, BUFFER_OPTIONS } from '../../src/tools/bufferOptions';

const defaultBuffer = bufferFrom(Object.fromEntries(BUFFER_OPTIONS.map((o) => [o.id, o.default])));
const bySite = (a: { start: number; strand: string }, b: { start: number; strand: string }) => a.start - b.start || a.strand.localeCompare(b.strand);
const productKey = (p: { start: number; size: number; strand: string; forward: { start: number }; reverse: { start: number } }) =>
  `${p.start}:${p.size}:${p.strand}:${p.forward.start}:${p.reverse.start}`;

describe('in-silico PCR, against an independent brute-force implementation (scripts/generate-pcr-fixtures.py)', () => {
  it.each(fixture.pcr.map((c, i) => [i, c] as const))('case %i', (_i, c) => {
    const options = { maxMismatches: c.maxMismatches, threePrimeExact: c.threePrimeExact, circular: c.circular, maxProductLength: c.maxProductLength };
    expect(findPrimerSites(c.template, c.forward, options)).toEqual([...c.forwardSites].sort(bySite));
    expect(findPrimerSites(c.template, c.reverse, options)).toEqual([...c.reverseSites].sort(bySite));
    const products = findProducts(c.template, c.forward, c.reverse, options);
    const sortByKey = <T extends Parameters<typeof productKey>[0]>(list: T[]) => [...list].sort((a, b) => productKey(a).localeCompare(productKey(b)));
    expect(sortByKey(products)).toEqual(sortByKey(c.products as typeof products));
  });

  it('covers both strands, mismatches, ambiguity codes and products across the origin', () => {
    const products = fixture.pcr.flatMap((c) => c.products);
    expect(products.some((p) => p.strand === '-')).toBe(true);
    expect(products.some((p) => p.end < p.start)).toBe(true);
    expect(products.some((p) => p.forward.mismatches + p.reverse.mismatches > 0)).toBe(true);
    expect(fixture.pcr.some((c) => c.products.length > 0 && /[^ACGT]/.test(c.forward))).toBe(true);
  });
});

describe('primer binding rules', () => {
  const template = 'GGGGGACGTTAGCATCGGATCCAGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGTTCAGCATGCAAGCTTACGGGGG';
  const forward = 'ACGTTAGCATCGGATCCA';
  const reverse = 'GTAAGCTTGCATGCTGAA';
  const options = { maxMismatches: 1, threePrimeExact: 5, circular: false, maxProductLength: 5000 };

  it('finds a product with the primers as written at its ends', () => {
    const [product] = findProducts(template, forward, reverse, options);
    expect(product).toMatchObject({ start: 6, end: 79, size: 74, strand: '+' });
    expect(product.amplicon.startsWith(forward)).toBe(true);
    expect(product.amplicon.endsWith('TTCAGCATGCAAGCTTAC')).toBe(true);
  });

  it('allows a mismatch away from the 3′ end, but not in the 3′ bases that must match', () => {
    const fivePrime = `T${forward.slice(1)}`;
    expect(findProducts(template, fivePrime, reverse, options)[0].forward.mismatches).toBe(1);
    expect(findProducts(template, fivePrime, reverse, options)[0].amplicon.startsWith(fivePrime)).toBe(true);
    // The second-last base is wrong.
    const threePrime = `${forward.slice(0, -2)}GA`;
    expect(findProducts(template, threePrime, reverse, options)).toEqual([]);
    expect(findProducts(template, threePrime, reverse, { ...options, threePrimeExact: 2 })).toEqual([]);
    expect(findProducts(template, threePrime, reverse, { ...options, threePrimeExact: 1 })).toHaveLength(1);
    expect(findProducts(template, threePrime, reverse, { ...options, threePrimeExact: 1, maxMismatches: 0 })).toEqual([]);
  });

  it('matches IUPAC codes in primers to their bases', () => {
    expect(findProducts(template, 'ACGTTAGCATCGGATCMA', reverse, { ...options, maxMismatches: 0 })).toHaveLength(1);
    expect(findProducts(template, 'ACGTTAGCATCGGATCKA', reverse, { ...options, maxMismatches: 1 })).toEqual([]);
    expect(findProducts(template, 'NNNNNNGCATCGGATCCA', reverse, { ...options, maxMismatches: 0 })).toHaveLength(1);
  });

  it('respects the maximum product length', () => {
    expect(findProducts(template, forward, reverse, { ...options, maxProductLength: 73 })).toEqual([]);
  });

  it('crosses the origin only on a circular template', () => {
    const rotated = template.slice(40) + template.slice(0, 40);
    expect(findProducts(rotated, forward, reverse, options)).toEqual([]);
    const [product] = findProducts(rotated, forward, reverse, { ...options, circular: true });
    expect(product).toMatchObject({ start: rotated.length - 34, end: 39, size: 74 });
    expect(product.amplicon).toBe(findProducts(template, forward, reverse, options)[0].amplicon);
  });

  it('reads products from the forward primer when it binds the bottom strand', () => {
    const flipped = findProducts(template, reverse, forward, options);
    expect(flipped[0]).toMatchObject({ strand: '-', start: 6, size: 74 });
    expect(flipped[0].amplicon.startsWith(reverse)).toBe(true);
  });
});

describe('primer complementarity and hairpins, against brute force', () => {
  it.each(fixture.complementarity.map((c) => [c.a, c.b, c] as const))('%s / %s', (a, b, c) => {
    expect(complementarity(a, b).any.length).toBe(c.any);
    expect(complementarity(a, b).aThreePrime).toBe(c.aThreePrime);
    expect(complementarity(a, b).bThreePrime).toBe(c.bThreePrime);
    expect(complementarity(a, a).any.length).toBe(c.selfAny);
    expect(complementarity(a, a).aThreePrime).toBe(c.selfThreePrime);
    expect(complementarity(a, a).bThreePrime).toBe(c.selfThreePrime);
    expect(longestHairpin(a).stem).toBe(c.hairpin);
  });
});

describe('constructed primer pairs', () => {
  it('flags a pair whose 3′ ends are complementary, and not one whose are not', () => {
    const dimer = complementarity('AGTCCTAGGCTTACAGAATTC', 'TCCAGTTGACGTAAGAATTC');
    expect(dimer).toMatchObject({ aThreePrime: 6, bThreePrime: 6 });
    // M13 forward and reverse sequencing primers.
    const clean = complementarity('AGCGGATAACAATTTCACACAGGA', 'TGTAAAACGACGGCCAGT');
    expect(Math.max(clean.aThreePrime, clean.bThreePrime)).toBeLessThan(4);
  });

  it('counts a run inside both primers for ANY but not for 3′', () => {
    const result = complementarity('AAGGATCCAAAAAAA', 'CCCCCCCGGATCCCC');
    expect(result.any).toEqual({ length: 6, aStart: 2 });
    expect(Math.max(result.aThreePrime, result.bThreePrime)).toBeLessThan(4);
  });

  it('finds a hairpin stem of 4 or more with a loop of at least 3', () => {
    expect(longestHairpin('CCCCGAAAAGGGG')).toMatchObject({ stem: 4, loop: 5 });
    expect(longestHairpin('AAACCCGTTTTT').stem).toBeLessThan(4);
    // GAATTC pairs with itself, but with no loop it is not a hairpin.
    expect(longestHairpin('TTGAATTCTT').stem).toBeLessThan(4);
  });
});

describe('Tm in the default PCR buffer equals Biopython Tm_NN(Na=50, Mg=1.5, dNTPs=0.6, dnac1=250, dnac2=0, saltcorr=7)', () => {
  it.each(fixture.tm.map((c) => [c.primer, c.tm] as const))('%s', (primer, tm) => {
    expect(tmNearestNeighbor(primer, defaultBuffer)).toBeCloseTo(tm, 8);
  });
});
