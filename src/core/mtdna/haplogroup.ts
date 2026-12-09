import { RCRS_LENGTH, refBase } from './annotate';
import type { MtVariant } from './calls';

/**
 * Haplogroup classification in the way Haplogrep 3 does it (Kulczynski measure over PhyloTree with phylogenetic
 * weights), reimplemented from haplogrep-core (github.com/genepi/haplogrep-core, MIT) so the scores match. Quirks of
 * the original are kept on purpose and noted where they matter.
 */

export interface Poly {
  position: number;
  kind: 'snv' | 'del' | 'ins';
  /** The base for an SNV (or the letter as written, such as Y), or the inserted bases. */
  bases: string;
  back: boolean;
  /** Haplogrep's text form, used to look up the weight. A back mutation is looked up without its "!". */
  text: string;
  /** Haplogrep counts two variants as equal on position and kind (and base for an SNV): any insertion at a position matches any other there. */
  match: string;
}

const TRANSITION: Record<string, string> = { A: 'G', G: 'A', C: 'T', T: 'C' };

export function parsePoly(raw: string): Poly {
  let text = raw.trim();
  const back = text.includes('!') || text.includes('@');
  text = text.replace(/[!@]/g, '').replace(/[()]/g, '');
  const deletion = /^(\d+)(?:d|del|DEL|D)$/.exec(text);
  if (deletion) {
    const position = Number(deletion[1]);
    return { position, kind: 'del', bases: '', back, text: `${position}d`, match: `${position}d` };
  }
  const insertion = /^(\d+)\.(\d|X)([A-Za-z]+)$/.exec(text);
  if (insertion) {
    const position = Number(insertion[1]);
    const bases = insertion[3].toUpperCase();
    return { position, kind: 'ins', bases, back, text: `${position}.${insertion[2]}${bases}`, match: `${position}i` };
  }
  const snv = /^(\d+)([A-Za-z])$/.exec(text);
  if (snv) {
    const position = Number(snv[1]);
    const base = snv[2].toUpperCase();
    return { position, kind: 'snv', bases: base, back, text: `${position}${base}`, match: `${position}${base}` };
  }
  if (/^\d+$/.test(text)) {
    // A bare position means the transition at that position. Its weight is looked up as e.g. "8289T", which the
    // weights table does not list (it lists "8289"), so it weighs 0, as in Haplogrep.
    const position = Number(text);
    const base = TRANSITION[refBase(position) ?? ''] ?? 'N';
    return { position, kind: 'snv', bases: base, back, text: `${position}${base}`, match: `${position}${base}` };
  }
  throw new Error(`Cannot read the variant "${raw}"`);
}

export interface PhyloNode {
  name: string;
  parent: number;
  depth: number;
  polys: Poly[];
}

export interface Phylotree {
  name: string;
  nodes: PhyloNode[];
  weights: Map<string, number>;
}

/** Reads the compact tree written by scripts/generate-phylotree.py. */
export function buildPhylotree(name: string, treeText: string, weightsText: string): Phylotree {
  const nodes: PhyloNode[] = [];
  const stack: number[] = [];
  // \r?\n: a Windows checkout with core.autocrlf turns the generated file's line ends into CRLF.
  for (const line of treeText.split(/\r?\n/)) {
    if (!line) continue;
    const [depthText, nodeName, polyText = ''] = line.split('\t');
    const depth = Number(depthText);
    stack.length = depth;
    nodes.push({ name: nodeName, parent: depth === 0 ? -1 : stack[depth - 1], depth, polys: polyText.split(' ').filter(Boolean).map(parsePoly) });
    stack.push(nodes.length - 1);
  }
  const weights = new Map<string, number>();
  for (const line of weightsText.split(/\r?\n/)) {
    const [poly, weight] = line.split(' ');
    if (poly) weights.set(poly, Number(weight));
  }
  return { name, nodes, weights };
}

export interface HaplogroupHit {
  haplogroup: string;
  /** Haplogrep's quality: the Kulczynski measure, from 0 to 1. */
  quality: number;
  node: number;
}

export interface Classification {
  hits: HaplogroupHit[];
  /** Variants the best haplogroup expects that the sample lacks. */
  missing: string[];
  /** Sample variants the best haplogroup does not explain (private mutations, or a sign of a wrong call). */
  extra: string[];
  profile: string[];
}

/** Scores every haplogroup in the tree and returns the best `top`. The sample covers the whole genome (1–16569). */
export function classify(tree: Phylotree, profile: readonly string[], top = 10): Classification {
  const sample = profile.map(parsePoly).filter((poly) => !poly.back && poly.position >= 1 && poly.position <= RCRS_LENGTH);
  const inSample = new Set(sample.map((poly) => poly.match));
  const weightOf = (poly: Poly) => tree.weights.get(poly.text) ?? 0;
  const sampleWeight = sample.reduce((sum, poly) => sum + weightOf(poly), 0);

  const found = new Float64Array(tree.nodes.length);
  const expected = new Float64Array(tree.nodes.length);
  const scores: HaplogroupHit[] = [];
  tree.nodes.forEach((node, index) => {
    let foundWeight = node.parent >= 0 ? found[node.parent] : 0;
    let expectedWeight = node.parent >= 0 ? expected[node.parent] : 0;
    for (const poly of node.polys) {
      const weight = weightOf(poly);
      if (poly.back) {
        expectedWeight -= weight;
        if (inSample.has(poly.match)) foundWeight -= weight;
      } else {
        expectedWeight += weight;
        if (inSample.has(poly.match)) foundWeight += weight;
      }
    }
    found[index] = foundWeight;
    expected[index] = expectedWeight;
    const inSampleRatio = sampleWeight > 0 ? foundWeight / sampleWeight : 0;
    const inGroupRatio = expectedWeight !== 0 ? foundWeight / expectedWeight : 1;
    const quality = inSampleRatio > 0 && inGroupRatio > 0 ? inSampleRatio * 0.5 + inGroupRatio * 0.5 : inSampleRatio > 0 ? inSampleRatio * 0.5 : inGroupRatio > 0 ? inGroupRatio * 0.5 : 0;
    scores.push({ haplogroup: node.name, quality, node: index });
  });

  // A stable sort keeps the tree order between equal scores, as Haplogrep's Collections.sort does.
  const hits = scores.sort((a, b) => b.quality - a.quality).slice(0, top);
  const best = hits[0];
  const path = best ? expectedProfile(tree, best.node) : [];
  const pathMatches = new Set(path.map((poly) => poly.match));
  return {
    hits,
    missing: path.filter((poly) => !inSample.has(poly.match)).map((poly) => poly.text),
    extra: sample.filter((poly) => !pathMatches.has(poly.match)).map((poly) => poly.text),
    profile: sample.map((poly) => poly.text),
  };
}

/** The variants (relative to the rCRS) a haplogroup is defined by: its path from the root, with back mutations removed. */
export function expectedProfile(tree: Phylotree, nodeIndex: number): Poly[] {
  const chain: number[] = [];
  for (let index = nodeIndex; index >= 0; index = tree.nodes[index].parent) chain.unshift(index);
  const profile = new Map<string, Poly>();
  for (const index of chain) {
    for (const poly of tree.nodes[index].polys) {
      if (poly.back) profile.delete(poly.match);
      else profile.set(poly.match, poly);
    }
  }
  return [...profile.values()].sort((a, b) => a.position - b.position);
}

/** Haplogrep warns at this quality or below. */
export const QUALITY_WARNING = 0.9;

/** Variants at or above this allele fraction go into the profile, as Haplogrep's default --hetLevel 0.9. */
export const PROFILE_FROM = 0.9;

/**
 * Turns VCF-style calls into Haplogrep variants: SNVs as "263G", deletions as one "523d" per deleted base, insertions
 * as "315.1C". Calls without a fraction count (they were genotyped as carried).
 */
export function profileFromVariants(variants: readonly MtVariant[], from = PROFILE_FROM): string[] {
  const out: string[] = [];
  for (const variant of variants) {
    if (variant.alleleFraction !== null && variant.alleleFraction < from - 1e-9) continue;
    const ref = variant.ref.toUpperCase();
    const alt = variant.alt.toUpperCase();
    if (!/^[ACGTN]+$/.test(ref) || !/^[ACGTN]+$/.test(alt)) continue;
    if (ref.length === alt.length) {
      for (let i = 0; i < ref.length; i++) if (ref[i] !== alt[i] && alt[i] !== 'N') out.push(`${variant.position + i}${alt[i]}`);
    } else if (alt.length === 1 && ref.startsWith(alt)) {
      for (let i = 1; i < ref.length; i++) out.push(`${variant.position + i}d`);
    } else if (ref.length === 1 && alt.startsWith(ref)) {
      out.push(`${variant.position}.1${alt.slice(1)}`);
    }
  }
  return [...new Set(out)];
}
