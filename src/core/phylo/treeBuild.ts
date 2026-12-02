import type { NewickNode } from './newick';

const leaf = (name: string): NewickNode => ({ name, length: null, children: [] });

function check(names: readonly string[], matrix: readonly (readonly number[])[]): void {
  if (names.length < 2) throw new Error('Provide at least two sequences to build a tree.');
  if (matrix.length !== names.length || matrix.some((row) => row.length !== names.length)) {
    throw new Error('The distance matrix must be square, with one row for each name.');
  }
}

function closestPair(distance: (i: number, j: number) => number, size: number): { i: number; j: number } {
  let best = { i: 1, j: 0 };
  let smallest = distance(1, 0);
  for (let i = 1; i < size; i++) {
    for (let j = 0; j < i; j++) {
      const value = distance(i, j);
      if (smallest > value) {
        smallest = value;
        best = { i, j };
      }
    }
  }
  return best;
}

export function neighborJoining(names: readonly string[], matrix: readonly (readonly number[])[]): NewickNode {
  check(names, matrix);
  let clusters = names.map(leaf);
  let d = matrix.map((row) => [...row]);

  if (clusters.length === 2) {
    const half = d[1][0] / 2;
    clusters[1].length = half;
    clusters[0].length = d[1][0] - half;
    return { name: '', length: null, children: [clusters[0], clusters[1]] };
  }

  while (clusters.length > 2) {
    const size = clusters.length;
    const spread = d.map((row) => row.reduce((sum, value) => sum + value, 0) / (size - 2));
    const { i, j } = closestPair((a, b) => d[a][b] - spread[a] - spread[b], size);
    const distance = d[i][j];
    const lengthI = (distance + spread[i] - spread[j]) / 2;
    clusters[i].length = lengthI;
    clusters[j].length = distance - lengthI;
    const joined: NewickNode = { name: '', length: null, children: [clusters[j], clusters[i]] };

    for (let k = 0; k < size; k++) {
      if (k === i || k === j) continue;
      d[j][k] = d[k][j] = (d[i][k] + d[j][k] - distance) / 2;
    }
    clusters[j] = joined;
    clusters = clusters.filter((_, index) => index !== i);
    d = d.filter((_, index) => index !== i).map((row) => row.filter((_, index) => index !== i));
  }

  const [first, second] = clusters;
  const root = first.children.length > 0 ? first : second;
  const other = root === first ? second : first;
  other.length = d[1][0];
  root.children.push(other);
  return root;
}

export function upgma(names: readonly string[], matrix: readonly (readonly number[])[]): NewickNode {
  check(names, matrix);
  let clusters = names.map((name) => ({ node: leaf(name), height: 0, size: 1 }));
  let d = matrix.map((row) => [...row]);

  while (clusters.length > 1) {
    const size = clusters.length;
    const { i, j } = closestPair((a, b) => d[a][b], size);
    const height = d[i][j] / 2;
    const a = clusters[i];
    const b = clusters[j];
    a.node.length = height - a.height;
    b.node.length = height - b.height;
    const merged = { node: { name: '', length: null, children: [b.node, a.node] } as NewickNode, height, size: a.size + b.size };

    for (let k = 0; k < size; k++) {
      if (k === i || k === j) continue;
      d[j][k] = d[k][j] = (d[i][k] * a.size + d[j][k] * b.size) / merged.size;
    }
    clusters[j] = merged;
    clusters = clusters.filter((_, index) => index !== i);
    d = d.filter((_, index) => index !== i).map((row) => row.filter((_, index) => index !== i));
  }
  return clusters[0].node;
}
