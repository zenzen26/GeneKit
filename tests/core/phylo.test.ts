import { describe, expect, it } from 'vitest';
import distanceFixtures from '../fixtures/phylo_distance.json';
import newickFixtures from '../fixtures/phylo_newick.json';
import buildFixtures from '../fixtures/phylo_build.json';
import { distanceMatrix, jukesCantor, pDistance } from '../../src/core/phylo/distance';
import { internalCount, leafDistances, leaves, missingLengths, parseNewick, toNewick, totalLength } from '../../src/core/phylo/newick';
import { neighborJoining, upgma } from '../../src/core/phylo/treeBuild';

function close(actual: readonly (readonly (number | null)[])[], expected: readonly (readonly (number | null)[])[], digits = 9) {
  expect(actual).toHaveLength(expected.length);
  actual.forEach((row, i) =>
    row.forEach((value, j) => {
      if (expected[i][j] === null) expect(value).toBeNull();
      else expect(value).toBeCloseTo(expected[i][j] as number, digits);
    }),
  );
}

describe('distance matrix matches Biopython (p-distance) and the Jukes-Cantor formula', () => {
  it.each(distanceFixtures.map((fixture, i) => ({ ...fixture, name: `set ${i + 1} (${fixture.seqs.length} sequences)` })))('$name', ({ names, seqs, p, jc }) => {
    const pMatrix = distanceMatrix(names, seqs, 'p');
    expect(pMatrix.names).toEqual(names);
    close(pMatrix.values, p, 12);
    close(distanceMatrix(names, seqs, 'jc').values, jc, 12);
  });

  it('skips gaps and ambiguous positions and reads U as T', () => {
    expect(pDistance('AC-TN', 'ACGTA')).toBe(0);
    expect(pDistance('ACGU', 'ACGT')).toBe(0);
    expect(pDistance('NNNN', 'ACGT')).toBeNull();
  });

  it('gives a known Jukes-Cantor value and marks saturated pairs as undefined', () => {
    expect(jukesCantor(0.1)).toBeCloseTo(0.1073256, 6);
    expect(jukesCantor(0)).toBe(0);
    expect(jukesCantor(0.75)).toBeNull();
    expect(distanceMatrix(['a', 'b'], ['AAAA', 'CCCC'], 'jc').values[0][1]).toBeNull();
  });

  it('needs two aligned sequences', () => {
    expect(() => distanceMatrix(['a'], ['ACGT'], 'p')).toThrow(/at least two/);
    expect(() => distanceMatrix(['a', 'b'], ['ACGT', 'ACG'], 'p')).toThrow(/aligned to the same length.*number 2 has 3/);
  });
});

describe('Newick parsing matches Biopython Phylo', () => {
  it.each(newickFixtures.map((fixture, i) => ({ ...fixture, name: `tree ${i + 1}: ${fixture.text.slice(0, 40)}` })))('$name', ({ text, leaves: names, total, rootLength, distances }) => {
    const tree = parseNewick(text);
    expect(leaves(tree).map((node) => node.name)).toEqual(names);
    expect(totalLength(tree)).toBeCloseTo(total, 9);
    expect(tree.length).toBe(rootLength);
    const result = leafDistances(tree);
    expect(result.names).toEqual(names);
    close(result.values, distances);
  });

  it.each(newickFixtures.map((fixture, i) => ({ ...fixture, name: `tree ${i + 1}` })))('writes and re-reads $name unchanged', ({ text }) => {
    expect(parseNewick(toNewick(parseNewick(text)))).toEqual(parseNewick(text));
  });
});

describe('Newick details', () => {
  it('reads quoted names with spaces and doubled quotes, internal labels and comments', () => {
    const tree = parseNewick("(('Homo sapiens':1,'it''s':2)Primates:3[a comment],Mus:4)Root;");
    expect(leaves(tree).map((n) => n.name)).toEqual(['Homo sapiens', "it's", 'Mus']);
    expect(tree.name).toBe('Root');
    expect(tree.children[0].name).toBe('Primates');
    expect(internalCount(tree)).toBe(2);
  });

  it('counts branches without a length and treats them as zero', () => {
    const tree = parseNewick('((A:1,B),C:2);');
    expect(missingLengths(tree)).toBe(2);
    expect(leafDistances(tree).values[0][1]).toBe(1);
  });

  it('accepts a single leaf and a missing final semicolon', () => {
    expect(leaves(parseNewick('A;')).map((n) => n.name)).toEqual(['A']);
    expect(leaves(parseNewick('(A,B)')).map((n) => n.name)).toEqual(['A', 'B']);
  });

  it('quotes names that need it when writing', () => {
    expect(toNewick(parseNewick("('a b':0.5,c:1);"))).toBe("('a b':0.5,c:1);");
  });

  it.each([
    ['', /Enter a tree/],
    ['(A,B', /parentheses are closed/],
    ['(A,B)) ;', /unexpected text/],
    ['(A:x,B);', /expected a branch length/],
    ["('A,B);", /quoted name is never closed/],
    ['(A,B)[oops;', /comment.*never closed/],
    ['(A B);', /expected "," or "\)" but found "B"/],
  ])('explains the problem with %j', (text, message) => {
    expect(() => parseNewick(text)).toThrow(message);
  });
});

describe('tree building', () => {
  const entries = buildFixtures.map((fixture, i) => ({ ...fixture, name: `matrix ${i + 1} (${fixture.names.length} taxa)` }));

  function reorder(tree: ReturnType<typeof neighborJoining>, names: readonly string[]): number[][] {
    const { names: found, values } = leafDistances(tree);
    const index = new Map(found.map((name, i) => [name, i]));
    return names.map((a) => names.map((b) => values[index.get(a)!][index.get(b)!]));
  }

  it.each(entries)('neighbour-joining gives the same leaf distances as Biopython: $name', ({ names, matrix, nj }) => {
    close(reorder(neighborJoining(names, matrix), names), nj);
  });

  it.each(entries)('UPGMA gives the same leaf distances as SciPy average linkage: $name', ({ names, matrix, upgma: expected }) => {
    close(reorder(upgma(names, matrix), names), expected);
  });

  it('UPGMA trees are ultrametric: every leaf is the same distance from the root', () => {
    const { names, matrix } = buildFixtures[3];
    const tree = upgma(names, matrix);
    const depths: number[] = [];
    const walk = (node: typeof tree, depth: number) => {
      if (node.children.length === 0) depths.push(depth);
      node.children.forEach((child) => walk(child, depth + (child.length ?? 0)));
    };
    walk(tree, 0);
    depths.forEach((depth) => expect(depth).toBeCloseTo(depths[0], 9));
  });

  it('handles two taxa and writes a parseable tree', () => {
    const tree = neighborJoining(['A', 'B'], [[0, 4], [4, 0]]);
    expect(toNewick(tree)).toBe('(A:2,B:2);');
    expect(toNewick(upgma(['A', 'B'], [[0, 4], [4, 0]]))).toBe('(A:2,B:2);');
  });

  it('joins three taxa into one internal node', () => {
    const tree = neighborJoining(['A', 'B', 'C'], [[0, 3, 4], [3, 0, 5], [4, 5, 0]]);
    expect(leaves(tree)).toHaveLength(3);
    expect(leafDistances(tree).values.flat().filter((v) => v > 0).sort()).toEqual([3, 3, 4, 4, 5, 5]);
  });

  it('needs at least two names and a square matrix', () => {
    expect(() => neighborJoining(['A'], [[0]])).toThrow(/at least two/);
    expect(() => upgma(['A', 'B'], [[0, 1]])).toThrow(/square/);
  });
});
