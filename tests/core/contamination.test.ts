import { describe, expect, it } from 'vitest';
import { annotateCall } from '../../src/core/mtdna/calls';
import { checkContamination, treeDistance } from '../../src/core/mtdna/contamination';
import { buildPhylotree, expectedProfile, type Poly } from '../../src/core/mtdna/haplogroup';
import { RCRS_SEQUENCE } from '../../src/core/mtdna/annotate';
import { PHYLOTREE_NAME, PHYLOTREE_TREE, PHYLOTREE_WEIGHTS } from '../../src/core/mtdna/phylotree.generated';

const tree = buildPhylotree(PHYLOTREE_NAME, PHYLOTREE_TREE, PHYLOTREE_WEIGHTS);
const nodeOf = (name: string) => tree.nodes.findIndex((node) => node.name === name);
const snvs = (name: string) => expectedProfile(tree, nodeOf(name)).filter((poly) => poly.kind === 'snv' && /^[ACGT]$/.test(poly.bases));

const call = (poly: Poly, alleleFraction: number, heteroplasmic: boolean) =>
  annotateCall({ sample: 's', position: poly.position, ref: RCRS_SEQUENCE[poly.position - 1], alt: poly.bases, alleleFraction, depth: 5000, filter: 'PASS', heteroplasmic });

describe('contamination check', () => {
  it('measures distance between haplogroups through their common ancestor', () => {
    expect(treeDistance(tree, nodeOf('H'), nodeOf('H'))).toBe(0);
    const h1 = nodeOf('H1');
    expect(treeDistance(tree, h1, tree.nodes[h1].parent)).toBe(1);
    expect(treeDistance(tree, nodeOf('L1b'), nodeOf('U7'))).toBeGreaterThan(10);
  });

  it('flags a mix of two people: a second haplogroup at a few percent, backed by its defining sites', () => {
    const major = new Map(snvs('L1b').map((poly) => [poly.match, poly]));
    const minor = new Map(snvs('U7').map((poly) => [poly.match, poly]));
    const variants = [
      ...[...major].map(([match, poly]) => call(poly, minor.has(match) ? 1 : 0.97, !minor.has(match))),
      ...[...minor].filter(([match]) => !major.has(match)).map(([, poly]) => call(poly, 0.03, true)),
    ];
    const check = checkContamination(tree, variants)!;
    expect(check.contaminated).toBe(true);
    expect(check.major.haplogroup).toMatch(/^L1b/);
    expect(check.minor.haplogroup).toMatch(/^U7/);
    expect(check.level).toBeCloseTo(0.03, 2);
  });

  it('does not flag one person with a few heteroplasmies, or a sample with none', () => {
    const own = snvs('H1').map((poly) => call(poly, 1, false));
    expect(checkContamination(tree, own)).toBeNull();
    const withNoise = [...own, call({ position: 3243, bases: 'G' } as Poly, 0.2, true), call({ position: 16189, bases: 'C' } as Poly, 0.3, true)];
    expect(checkContamination(tree, withNoise)!.contaminated).toBe(false);
  });
});
