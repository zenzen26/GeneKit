import { DNA_COMPLEMENT, IUPAC_BASES } from '../tables/iupac';

// Watson–Crick only; an ambiguity code pairs when any of its bases could.
function pairsWith(a: string, b: string): boolean {
  const left = IUPAC_BASES[a] ?? '';
  const right = IUPAC_BASES[b] ?? '';
  return [...left].some((base) => right.includes(DNA_COMPLEMENT[base]));
}

export interface ComplementRun {
  /** Consecutive base pairs. 0 when nothing pairs. */
  length: number;
  /** 0-based first base of the run in `a`. */
  aStart: number;
}

export interface Complementarity {
  /** Longest run anywhere, with the two strands antiparallel at any offset. */
  any: ComplementRun;
  /**
   * Longest runs that include the 3′-terminal base of `a` (the last `aThreePrime` bases of `a`) and of `b`: a duplex
   * that polymerase can extend, the cause of primer dimers.
   */
  aThreePrime: number;
  bThreePrime: number;
}

/**
 * Longest runs of complementary bases between primers `a` and `b` (pass the same primer twice for self-complementarity).
 * Alignment-based, in the spirit of Primer3's older ANY and END scores: counts of consecutive pairs, not ΔG.
 */
export function complementarity(a: string, b: string): Complementarity {
  const x = a.toUpperCase().replaceAll('U', 'T');
  const y = b.toUpperCase().replaceAll('U', 'T');
  const none: ComplementRun = { length: 0, aStart: 0 };
  let any = none;
  let aThreePrime = 0;
  let bThreePrime = 0;
  // a[i] pairs with b[j] where i + j is constant along an antiparallel diagonal.
  for (let sum = 0; sum <= x.length + y.length - 2; sum++) {
    let run = 0;
    for (let i = Math.max(0, sum - y.length + 1); i <= Math.min(x.length - 1, sum); i++) {
      run = pairsWith(x[i], y[sum - i]) ? run + 1 : 0;
      if (run === 0) continue;
      // A run ends here only if the next pair along the diagonal does not continue it.
      const next = i + 1;
      if (next <= Math.min(x.length - 1, sum) && pairsWith(x[next], y[sum - next])) continue;
      if (run > any.length) any = { length: run, aStart: i - run + 1 };
      if (i === x.length - 1) aThreePrime = Math.max(aThreePrime, run);
      if (sum - (i - run + 1) === y.length - 1) bThreePrime = Math.max(bThreePrime, run);
    }
  }
  return { any, aThreePrime, bThreePrime };
}

export interface Hairpin {
  /** Base pairs in the longest stem with a loop of at least `minLoop` unpaired bases; 0 when none. */
  stem: number;
  loop: number;
  /** 0-based start of the stem's 5′ arm. */
  start: number;
}

/** Longest self-complementary stem (consecutive pairs) closing a loop of at least `minLoop` bases. */
export function longestHairpin(primer: string, minLoop = 3): Hairpin {
  const s = primer.toUpperCase().replaceAll('U', 'T');
  let best: Hairpin = { stem: 0, loop: 0, start: 0 };
  for (let i = 0; i < s.length; i++) {
    for (let j = s.length - 1; j - i - 1 >= minLoop; j--) {
      let stem = 0;
      while (j - stem - (i + stem) - 1 >= minLoop && pairsWith(s[i + stem], s[j - stem])) stem++;
      if (stem > best.stem) best = { stem, loop: j - i - 2 * stem + 1, start: i };
    }
  }
  return best;
}
