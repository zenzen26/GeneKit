import { describe, expect, it } from 'vitest';
import digestFixtures from '../fixtures/digest.json';
import { digest, findCuts, fragmentsBetween, parseEnzymeNames, type Topology } from '../../src/core/motifs/digest';
import { DIGEST_ENZYMES } from '../../src/core/tables/enzymes.generated';

const enzyme = (name: string) => DIGEST_ENZYMES.find((e) => e.name === name)!;

/** Biopython gives the first base after the cut; on a circular sequence a cut after the last base is position 1. */
const toBiopython = (cut: number, length: number, linear: boolean) => (linear ? cut + 1 : (cut % length) + 1);

/** Whether two lists are the same circle, starting anywhere. */
const sameCycle = (a: number[], b: number[]) =>
  a.length === b.length && (a.length === 0 || a.some((_, shift) => b.every((value, i) => value === a[(i + shift) % a.length])));

interface DigestCase {
  seq: string;
  linear: boolean;
  enzymes: string[];
  sites: Record<string, number[]>;
  fragments: Record<string, number[] | undefined>;
  fragmentsCycle: Record<string, number[]>;
  combined: number[];
}

const cases = (digestFixtures.cases as unknown as DigestCase[]).map((c, index) => ({ ...c, index, length: c.seq.length, topology: (c.linear ? 'linear' : 'circular') as Topology }));

describe('virtual digest matches Biopython Bio.Restriction', () => {
  it('covers linear and circular sequences, both strands and wrapped digests', () => {
    expect(new Set(cases.map((c) => c.topology))).toEqual(new Set(['linear', 'circular']));
    expect(cases.some((c) => c.length === 20_000)).toBe(true);
    expect(cases.filter((c) => Object.keys(c.fragmentsCycle).length > 0).length).toBeGreaterThan(5);
  });

  it.each(cases)('case $index: $topology, $length bp, $enzymes', (c) => {
    for (const name of c.enzymes) {
      const cuts = findCuts(c.seq, enzyme(name), c.topology);
      // Biopython lists a cut twice when sites on both strands make it (and catalyse then gives a 0 bp fragment).
      const sites = [...new Set(c.sites[name])];
      expect(cuts.map((cut) => toBiopython(cut, c.length, c.linear)).sort((a, b) => a - b), `${name} sites`).toEqual(sites);

      const lengths = fragmentsBetween(cuts, c.length, c.topology).map((f) => f.length);
      const catalysed = c.fragments[name]?.filter((length) => length > 0);
      // Biopython lists a circular digest from the fragment across the origin; this lists it last.
      if (catalysed) expect(c.linear || cuts.length === 0 ? lengths : [lengths.at(-1)!, ...lengths.slice(0, -1)], `${name} fragments`).toEqual(catalysed);
      else expect(sameCycle(lengths, c.fragmentsCycle[name]), `${name} fragments around the circle`).toBe(true);
    }
    const together = digest(c.seq, c.enzymes.map(enzyme), c.topology);
    expect(together.fragments.map((f) => f.length)).toEqual(c.combined);
  });
});

describe('virtual digest details', () => {
  it('cuts EcoRI across the origin of a circle, giving fragments that wrap', () => {
    const seq = `ATTC${'A'.repeat(40)}GAATTC${'T'.repeat(40)}GA`;
    const { enzymes, fragments } = digest(seq, [enzyme('EcoRI')], 'circular');
    expect(enzymes[0].cuts).toEqual([45, 91]);
    expect(fragments).toEqual([
      { start: 46, end: 91, length: 46 },
      { start: 92, end: 45, length: 46 },
    ]);
    expect(findCuts(seq, enzyme('EcoRI'), 'linear')).toEqual([45]);
  });

  it('finds a Type IIS site on the bottom strand and cuts outside it', () => {
    // GAGACC is BsaI's site read on the bottom strand: the top strand is cut 5 bases to its left.
    const seq = `${'A'.repeat(20)}GAGACC${'T'.repeat(20)}`;
    expect(findCuts(seq, enzyme('BsaI'), 'linear')).toEqual([15]);
    expect(findCuts(`${'A'.repeat(20)}GGTCTC${'T'.repeat(20)}`, enzyme('BsaI'), 'linear')).toEqual([27]);
  });

  it('drops a linear cut that falls off the end, but keeps it on a circle', () => {
    const seq = `AAGAGACC${'T'.repeat(30)}`;
    expect(findCuts(seq, enzyme('BsaI'), 'linear')).toEqual([]);
    expect(findCuts(seq, enzyme('BsaI'), 'circular')).toEqual([35]);
  });

  it('counts a cut after the last base of a circle as a cut at the origin', () => {
    expect(fragmentsBetween([10], 10, 'circular')).toEqual([{ start: 1, end: 10, length: 10 }]);
    expect(fragmentsBetween([], 10, 'circular')).toEqual([{ start: 1, end: 10, length: 10 }]);
  });

  it('reads enzyme names in any case, and suggests close matches', () => {
    expect(parseEnzymeNames('ecori, BSAI  bsai').map((e) => e.name)).toEqual(['EcoRI', 'BsaI']);
    expect(() => parseEnzymeNames('EcoR1')).toThrow('Unknown enzyme "EcoR1". Did you mean EcoRI');
    expect(() => parseEnzymeNames('Zzzzzz')).toThrow(/Known enzymes: .*BsaI/);
    expect(() => parseEnzymeNames(' , ')).toThrow(/Enter one or more/);
  });
});
