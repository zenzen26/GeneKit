import type { DigestEnzyme } from '../tables/enzymes';
import { DIGEST_ENZYMES } from '../tables/enzymes.generated';
import { reverseComplement } from '../sequence/strand';
import { iupacToRegex } from './findMotif';

export type Topology = 'linear' | 'circular';

export interface Fragment {
  /** 1-based, inclusive. On a circular sequence a fragment across the origin has start > end. */
  start: number;
  end: number;
  length: number;
}

export interface EnzymeCuts {
  enzyme: DigestEnzyme;
  /** Bases after which the top strand is cut (1-based, sorted). */
  cuts: number[];
}

export interface Digest {
  enzymes: EnzymeCuts[];
  fragments: Fragment[];
}

const siteStarts = (text: string, pattern: string) => [...text.matchAll(iupacToRegex(pattern))].map((m) => m.index + 1);

/**
 * Where an enzyme cuts the top strand, as Bio.Restriction's search finds it. A site can lie on either strand. On a
 * linear sequence a cut counts only if both strands are cut inside it; on a circular one sites may span the origin.
 */
export function findCuts(sequence: string, enzyme: DigestEnzyme, topology: Topology): number[] {
  const dna = sequence.toUpperCase().replaceAll('U', 'T');
  const n = dna.length;
  const text = topology === 'circular' ? dna + dna.slice(0, enzyme.site.length - 1) : dna;
  // Positions here are the first base after the top-strand cut, as in Biopython.
  const after = siteStarts(text, enzyme.site).map((start) => start + enzyme.cut);
  if (!enzyme.palindromic) {
    after.push(...siteStarts(text, reverseComplement(enzyme.site, 'dna')).map((start) => start - enzyme.reverseCut));
  }
  const cuts =
    topology === 'linear'
      ? after.filter((p) => p > 1 && p <= n && p - enzyme.overhang > 1 && p - enzyme.overhang <= n).map((p) => p - 1)
      : after.map((p) => ((((p - 2) % n) + n) % n) + 1);
  return [...new Set(cuts)].sort((a, b) => a - b);
}

/** The top-strand pieces between cuts, in order along the sequence. */
export function fragmentsBetween(cuts: readonly number[], length: number, topology: Topology): Fragment[] {
  const sorted = [...new Set(cuts)].sort((a, b) => a - b);
  if (sorted.length === 0) return [{ start: 1, end: length, length }];
  if (topology === 'linear') {
    const edges = [0, ...sorted, length];
    return edges.slice(1).map((end, i) => ({ start: edges[i] + 1, end, length: end - edges[i] }));
  }
  return sorted.map((cut, i) => {
    const end = sorted[(i + 1) % sorted.length];
    return { start: (cut % length) + 1, end, length: (end - cut + length) % length || length };
  });
}

export function digest(sequence: string, enzymes: readonly DigestEnzyme[], topology: Topology): Digest {
  const found = enzymes.map((enzyme) => ({ enzyme, cuts: findCuts(sequence, enzyme, topology) }));
  return { enzymes: found, fragments: fragmentsBetween(found.flatMap(({ cuts }) => cuts), sequence.length, topology) };
}

function editDistance(a: string, b: string): number {
  let previous = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    for (let j = 1; j <= b.length; j++) {
      current[j] = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    previous = current;
  }
  return previous[b.length];
}

const byName = new Map(DIGEST_ENZYMES.map((enzyme) => [enzyme.name.toLowerCase(), enzyme]));

function unknownEnzyme(name: string): Error {
  const close = DIGEST_ENZYMES.map((enzyme) => ({ name: enzyme.name, distance: editDistance(name.toLowerCase(), enzyme.name.toLowerCase()) }))
    .filter(({ distance }) => distance <= 2)
    .sort((a, b) => a.distance - b.distance)
    .slice(0, 3)
    .map((enzyme) => enzyme.name);
  const hint = close.length
    ? `Did you mean ${close.join(' or ')}?`
    : `Known enzymes: ${DIGEST_ENZYMES.map((enzyme) => enzyme.name).join(', ')}.`;
  return new Error(`Unknown enzyme "${name}". ${hint}`);
}

/** Enzymes from a list of names separated by commas or spaces, ignoring case and repeats. */
export function parseEnzymeNames(text: string): DigestEnzyme[] {
  const names = text.split(/[\s,;]+/).filter(Boolean);
  if (names.length === 0) throw new Error('Enter one or more enzyme names, separated by commas, such as EcoRI, BsaI.');
  const enzymes = names.map((name) => {
    const enzyme = byName.get(name.toLowerCase());
    if (!enzyme) throw unknownEnzyme(name);
    return enzyme;
  });
  return [...new Set(enzymes)];
}
