import { describe, expect, it } from 'vitest';
import { annotateCall } from '../../src/core/mtdna/calls';
import { buildPhylotree, classify, expectedProfile, parsePoly, profileFromVariants } from '../../src/core/mtdna/haplogroup';
import { PHYLOTREE_NAME, PHYLOTREE_TREE, PHYLOTREE_WEIGHTS } from '../../src/core/mtdna/phylotree.generated';

const tree = buildPhylotree(PHYLOTREE_NAME, PHYLOTREE_TREE, PHYLOTREE_WEIGHTS);

describe('the bundled PhyloTree', () => {
  it('has every haplogroup of PhyloTree 17 Forensic Update, rooted at the rCRS haplogroup', () => {
    expect(tree.nodes).toHaveLength(6380);
    expect(tree.nodes[0]).toMatchObject({ name: 'H2a2a1', parent: -1, polys: [] });
    expect(new Set(tree.nodes.map((node) => node.name)).size).toBe(6380);
    expect(tree.weights.size).toBe(5270);
  });

  it('reads the same tree with Windows line endings', () => {
    const crlf = buildPhylotree('', PHYLOTREE_TREE.replace(/\n/g, '\r\n'), PHYLOTREE_WEIGHTS.replace(/\n/g, '\r\n'));
    expect(crlf.nodes.map((node) => node.polys.map((poly) => poly.text))).toEqual(tree.nodes.map((node) => node.polys.map((poly) => poly.text)));
    expect([...crlf.weights]).toEqual([...tree.weights]);
  });

  it('reads every variant notation the tree uses', () => {
    expect(parsePoly('263G')).toMatchObject({ position: 263, kind: 'snv', text: '263G', back: false });
    expect(parsePoly('152C!')).toMatchObject({ position: 152, kind: 'snv', text: '152C', back: true });
    expect(parsePoly('249d')).toMatchObject({ position: 249, kind: 'del', text: '249d' });
    expect(parsePoly('523DEL')).toMatchObject({ position: 523, kind: 'del', text: '523d' });
    expect(parsePoly('315.1C')).toMatchObject({ position: 315, kind: 'ins', text: '315.1C', match: '315i' });
    expect(parsePoly('5899.XC')).toMatchObject({ text: '5899.XC', match: '5899i' });
    expect(parsePoly('16172Y')).toMatchObject({ kind: 'snv', bases: 'Y' });
    // A bare position means the transition at that position.
    expect(parsePoly('8289')).toMatchObject({ kind: 'snv', position: 8289 });
  });
});

// Expected results come from Haplogrep 3's own tests (github.com/genepi/haplogrep3, test-data/expected), which use
// phylotree-fu-rcrs 1.0. Its tree and weights files are byte-identical to the 1.3 release bundled here.
describe('classification matches Haplogrep 3', () => {
  const H100 = '263G 315.1C 750G 1041G 1438G 4769G 8860G 9410G 12358G 13656C 15326G 16189C 16192T 16519C'.split(' ');

  it('gives the H100 test sample H100 with quality 0.8356', () => {
    const result = classify(tree, H100, 1);
    expect(result.hits[0].haplogroup).toBe('H100');
    expect(result.hits[0].quality.toFixed(4)).toBe('0.8356');
  });

  it('ranks the top ten for H100 exactly as Haplogrep does', () => {
    const expected = [
      ['H100', '0.8356'], ['H', '0.8065'], ['H+152', '0.7980'], ['H+195', '0.7906'], ['H+16129', '0.7842'],
      ['H1+16189', '0.7800'], ['H+195+146', '0.7772'], ['H+13708', '0.7772'], ['H+16291', '0.7772'],
    ];
    const hits = classify(tree, H100, 10).hits.map((hit) => [hit.haplogroup, hit.quality.toFixed(4)]);
    expect(hits.slice(0, expected.length)).toEqual(expected);
  });

  it('gives a sample with only an ambiguous base the rCRS haplogroup H2a2a1 at 0.5', () => {
    // Haplogrep's R.hsd test: "73R" alone. GeneKit skips the ambiguous call, which leaves an empty profile.
    const result = classify(tree, [], 1);
    expect(result.hits[0]).toMatchObject({ haplogroup: 'H2a2a1' });
    expect(result.hits[0].quality.toFixed(4)).toBe('0.5000');
  });
});

describe('every haplogroup is found from its own variants', () => {
  // All 6,380 pass (checked once, about 15 s); every 10th is checked here to keep the suite quick.
  it('ranks a haplogroup first, alone, when given exactly its defining variants', () => {
    const wrong: string[] = [];
    for (let index = 0; index < tree.nodes.length; index += 10) {
      const profile = expectedProfile(tree, index).map((poly) => poly.text);
      const [first, second] = classify(tree, profile, 2).hits;
      if (first.haplogroup !== tree.nodes[index].name || second.quality === first.quality) wrong.push(`${tree.nodes[index].name} -> ${first.haplogroup}`);
    }
    expect(wrong).toEqual([]);
  });
});

describe('turning calls into a profile', () => {
  const call = (position: number, ref: string, alt: string, alleleFraction: number | null) =>
    annotateCall({ sample: 's', position, ref, alt, alleleFraction, depth: 100, filter: 'PASS' });

  it('keeps calls at 90% or more, and splits deletions and insertions into Haplogrep notation', () => {
    const profile = profileFromVariants([
      call(263, 'A', 'G', 0.99),
      call(3243, 'A', 'G', 0.4),
      call(16189, 'T', 'C', 0.9),
      call(73, 'A', 'G', null),
      call(522, 'CAC', 'C', 1),
      call(310, 'T', 'TC', 0.95),
    ]);
    expect(profile).toEqual(['263G', '16189C', '73G', '523d', '524d', '310.1C']);
    expect(profileFromVariants([call(3243, 'A', 'G', 0.4)], 0.3)).toEqual(['3243G']);
  });
});
