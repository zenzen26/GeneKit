export interface GenotypeCounts {
  AA: number;
  Aa: number;
  aa: number;
}

export interface HweTest {
  n: number;
  /** Frequency of A, (2·AA + Aa) / 2n. */
  p: number;
  q: number;
  expected: GenotypeCounts;
  /** Pearson's chi-square with 1 degree of freedom; undefined when only one allele is present. */
  chiSquare?: { statistic: number; p: number };
  exactP: number;
}

const FORMAT_HELP = 'Enter three genotype counts, as "AA 298, Aa 489, aa 213" or just "298 489 213" (in the order AA, Aa, aa).';
const LABELS: Record<string, keyof GenotypeCounts> = { AA: 'AA', Aa: 'Aa', aA: 'Aa', aa: 'aa' };

/** Reads "AA 298, Aa 489, aa 213" (labels in any order, with optional ":" or "=") or three bare numbers in the order AA, Aa, aa. */
export function parseGenotypeCounts(text: string): GenotypeCounts {
  const tokens = text.split(/[\s,;:=]+/).filter(Boolean);
  if (tokens.length === 0) throw new Error(FORMAT_HELP);
  const count = (token: string) => {
    if (!/^\d+$/.test(token)) throw new Error(`"${token}" is not a whole number of people. ${FORMAT_HELP}`);
    return Number(token);
  };
  if (tokens.every((token) => /^\d+$/.test(token))) {
    if (tokens.length !== 3) throw new Error(`Found ${tokens.length} numbers, not 3. ${FORMAT_HELP}`);
    const [AA, Aa, aa] = tokens.map(count);
    return { AA, Aa, aa };
  }
  const counts: Partial<GenotypeCounts> = {};
  if (tokens.length !== 6) throw new Error(FORMAT_HELP);
  for (let i = 0; i < 6; i += 2) {
    const genotype = LABELS[tokens[i]];
    if (!genotype) throw new Error(`"${tokens[i]}" is not a genotype label (use AA, Aa and aa). ${FORMAT_HELP}`);
    if (counts[genotype] !== undefined) throw new Error(`${genotype} is given twice.`);
    counts[genotype] = count(tokens[i + 1]);
  }
  return counts as GenotypeCounts;
}

/** Upper tail of the chi-square distribution with 1 degree of freedom: Q(1/2, x/2), by series or continued fraction. */
export function chiSquareSf1(x: number): number {
  if (!(x > 0)) return 1;
  const a = 0.5;
  const y = x / 2;
  const front = Math.exp(-y + a * Math.log(y) - 0.5 * Math.log(Math.PI));
  if (y < a + 1) {
    let term = 1 / a;
    let sum = term;
    for (let n = 1; n < 500 && term > sum * 1e-17; n++) {
      term *= y / (a + n);
      sum += term;
    }
    return 1 - front * sum;
  }
  // Modified Lentz evaluation of the continued fraction for Q(a, y).
  const tiny = 1e-300;
  let b = y + 1 - a;
  let c = 1 / tiny;
  let d = 1 / b;
  let h = d;
  for (let i = 1; i < 500; i++) {
    const an = -i * (i - a);
    b += 2;
    d = an * d + b;
    if (Math.abs(d) < tiny) d = tiny;
    c = b + an / c;
    if (Math.abs(c) < tiny) c = tiny;
    d = 1 / d;
    const delta = d * c;
    h *= delta;
    if (Math.abs(delta - 1) < 1e-16) break;
  }
  return front * h;
}

/**
 * Exact test of Hardy-Weinberg equilibrium, two-sided: Wigginton, Cutler & Abecasis (2005) Am J Hum Genet 76:887–893,
 * a line-by-line port of their SNPHWE C code. The p-value sums the probabilities of every heterozygote count (given
 * the allele counts) that is no more likely than the one observed.
 */
export function hweExact(hets: number, hom1: number, hom2: number): number {
  const homc = Math.max(hom1, hom2);
  const homr = Math.min(hom1, hom2);
  const rareCopies = 2 * homr + hets;
  const genotypes = hets + homc + homr;
  if (genotypes === 0) return 1;
  const probs = new Float64Array(rareCopies + 1);

  let mid = Math.floor((rareCopies * (2 * genotypes - rareCopies)) / (2 * genotypes));
  if ((rareCopies & 1) !== (mid & 1)) mid++;

  let currHomr = (rareCopies - mid) / 2;
  let currHomc = genotypes - mid - currHomr;
  probs[mid] = 1;
  let sum = probs[mid];
  for (let currHets = mid; currHets > 1; currHets -= 2) {
    probs[currHets - 2] = (probs[currHets] * currHets * (currHets - 1)) / (4 * (currHomr + 1) * (currHomc + 1));
    sum += probs[currHets - 2];
    currHomr++;
    currHomc++;
  }

  currHomr = (rareCopies - mid) / 2;
  currHomc = genotypes - mid - currHomr;
  for (let currHets = mid; currHets <= rareCopies - 2; currHets += 2) {
    probs[currHets + 2] = (probs[currHets] * 4 * currHomr * currHomc) / ((currHets + 2) * (currHets + 1));
    sum += probs[currHets + 2];
    currHomr--;
    currHomc--;
  }

  for (let i = 0; i <= rareCopies; i++) probs[i] /= sum;
  let p = 0;
  for (let i = 0; i <= rareCopies; i++) {
    if (probs[i] > probs[hets]) continue;
    p += probs[i];
  }
  return Math.min(1, p);
}

export function hweTest({ AA, Aa, aa }: GenotypeCounts): HweTest {
  const n = AA + Aa + aa;
  if (n === 0) throw new Error('The counts add up to 0. Enter at least one person.');
  const p = (2 * AA + Aa) / (2 * n);
  const q = 1 - p;
  const expected = { AA: n * p * p, Aa: 2 * n * p * q, aa: n * q * q };
  let chiSquare: HweTest['chiSquare'];
  if (p > 0 && q > 0) {
    const statistic = ([['AA', AA], ['Aa', Aa], ['aa', aa]] as const).reduce((total, [g, observed]) => total + (observed - expected[g]) ** 2 / expected[g], 0);
    chiSquare = { statistic, p: chiSquareSf1(statistic) };
  }
  return { n, p, q, expected, chiSquare, exactP: hweExact(Aa, AA, aa) };
}
