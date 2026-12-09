import { IUPAC_BASES } from '../tables/iupac';
import { reverseComplement } from '../sequence/strand';

export interface BindingOptions {
  /** Most mismatches allowed over the whole primer. */
  maxMismatches: number;
  /** How many bases at the primer's 3′ end must match exactly. */
  threePrimeExact: number;
  /** Treat the template as a circle, so sites and products can cross the origin. */
  circular: boolean;
}

export interface PcrOptions extends BindingOptions {
  maxProductLength: number;
}

/**
 * Where a primer anneals. `start` is the 0-based first base of the site on the template's top strand.
 * Strand '+': the primer reads like the top strand there and extends rightwards; '-': it reads like the
 * bottom strand and extends leftwards.
 */
export interface PrimerSite {
  start: number;
  strand: '+' | '-';
  mismatches: number;
}

export interface PcrProduct {
  forward: PrimerSite;
  reverse: PrimerSite;
  /** 1-based, on the top strand. On a circular template `end` < `start` when the product crosses the origin. */
  start: number;
  end: number;
  size: number;
  /** '+' when the forward primer reads like the top strand. */
  strand: '+' | '-';
  /** 5′→3′ from the forward primer: the primers as written at the ends, the template between them. */
  amplicon: string;
}

function primerCodes(primer: string): string[] {
  const codes = [...primer.toUpperCase().replaceAll('U', 'T')].map((code) => {
    const bases = IUPAC_BASES[code];
    if (!bases) throw new Error(`"${code}" in a primer is not a nucleotide or IUPAC ambiguity code.`);
    return bases;
  });
  if (codes.length === 0) throw new Error('A primer is empty.');
  return codes;
}

const toDna = (sequence: string) => sequence.toUpperCase().replaceAll('U', 'T');

/** Starts in `text` (0 ≤ start < `starts`) where `codes` match with the 3′ end at the right. */
function scan(text: string, codes: readonly string[], starts: number, { maxMismatches, threePrimeExact }: BindingOptions) {
  const hits: { index: number; mismatches: number }[] = [];
  const length = codes.length;
  const exactFrom = length - Math.min(threePrimeExact, length);
  for (let index = 0; index < starts; index++) {
    let mismatches = 0;
    // From the 3′ end, so a mismatch in the exact zone or too many mismatches stop the site early.
    for (let k = length - 1; k >= 0; k--) {
      if (codes[k].includes(text[index + k])) continue;
      if (k >= exactFrom || ++mismatches > maxMismatches) {
        mismatches = -1;
        break;
      }
    }
    if (mismatches >= 0) hits.push({ index, mismatches });
  }
  return hits;
}

/** Every site where `primer` anneals to the template, on both strands. Template ambiguity codes count as mismatches. */
export function findPrimerSites(template: string, primer: string, options: BindingOptions): PrimerSite[] {
  const codes = primerCodes(primer);
  const top = toDna(template);
  const n = top.length;
  const length = codes.length;
  if (length > n) return [];
  const bottom = reverseComplement(top, 'dna');
  const starts = options.circular ? n : n - length + 1;
  const wrap = (text: string) => (options.circular ? text + text.slice(0, length - 1) : text);

  const sites: PrimerSite[] = scan(wrap(top), codes, starts, options).map(({ index, mismatches }) => ({ start: index, strand: '+', mismatches }));
  for (const { index, mismatches } of scan(wrap(bottom), codes, starts, options)) {
    sites.push({ start: (((n - index - length) % n) + n) % n, strand: '-', mismatches });
  }
  return sites.sort((a, b) => a.start - b.start || (a.strand === '+' ? -1 : 1));
}

function slice(top: string, from: number, size: number): string {
  if (size <= 0) return '';
  const end = from + size;
  return end <= top.length ? top.slice(from, end) : top.slice(from) + top.slice(0, end - top.length);
}

/**
 * Products from a forward and a reverse primer facing each other: one primer on '+' upstream of the other on '-',
 * sites not overlapping, product no longer than `maxProductLength` (and, on a circle, than the template).
 * Products primed by one primer alone are not included. Returns the binding sites too, so callers need not scan twice.
 */
export function runPcr(template: string, forward: string, reverse: string, options: PcrOptions): { forwardSites: PrimerSite[]; reverseSites: PrimerSite[]; products: PcrProduct[] } {
  const top = toDna(template);
  const n = top.length;
  if (n === 0) throw new Error('The template is empty.');
  const fLength = primerCodes(forward).length;
  const rLength = primerCodes(reverse).length;
  const forwardSites = findPrimerSites(top, forward, options);
  const reverseSites = findPrimerSites(top, reverse, options);
  const limit = options.circular ? Math.min(options.maxProductLength, n) : options.maxProductLength;

  const products: PcrProduct[] = [];
  const pair = (left: PrimerSite, leftLength: number, right: PrimerSite, rightLength: number, forwardOnLeft: boolean) => {
    const gap = options.circular ? (((right.start - left.start) % n) + n) % n : right.start - left.start;
    const size = gap + rightLength;
    if (gap < leftLength || size > limit) return;
    const leftPrimer = toDna(forwardOnLeft ? forward : reverse);
    const rightPrimer = toDna(forwardOnLeft ? reverse : forward);
    const topProduct = leftPrimer + slice(top, (left.start + leftLength) % n, gap - leftLength) + reverseComplement(rightPrimer, 'dna');
    products.push({
      forward: forwardOnLeft ? left : right,
      reverse: forwardOnLeft ? right : left,
      start: left.start + 1,
      end: ((left.start + size - 1) % n) + 1,
      size,
      strand: forwardOnLeft ? '+' : '-',
      amplicon: forwardOnLeft ? topProduct : reverseComplement(topProduct, 'dna'),
    });
  };

  for (const f of forwardSites) {
    for (const r of reverseSites) {
      if (f.strand === '+' && r.strand === '-') pair(f, fLength, r, rLength, true);
      if (r.strand === '+' && f.strand === '-') pair(r, rLength, f, fLength, false);
    }
  }
  products.sort((a, b) => a.start - b.start || a.size - b.size);
  return { forwardSites, reverseSites, products };
}

export const findProducts = (template: string, forward: string, reverse: string, options: PcrOptions): PcrProduct[] =>
  runPcr(template, forward, reverse, options).products;
