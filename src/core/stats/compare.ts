const PURINES = new Set(['A', 'G']);
const PYRIMIDINES = new Set(['C', 'T']);

export function hammingDistance(a: string, b: string): { distance: number; positions: number[] } {
  if (a.length !== b.length) {
    throw new Error(`Hamming distance needs sequences of equal length, but they have ${a.length} and ${b.length} characters.`);
  }
  const positions: number[] = [];
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) positions.push(i + 1);
  return { distance: positions.length, positions };
}

export interface Substitutions {
  transitions: number;
  transversions: number;
  ratio: number | null;
}

export function substitutionCounts(a: string, b: string): Substitutions {
  if (a.length !== b.length) {
    throw new Error(`The sequences must have equal length, but they have ${a.length} and ${b.length} characters.`);
  }
  let transitions = 0;
  let transversions = 0;
  for (let i = 0; i < a.length; i++) {
    const x = a[i] === 'U' ? 'T' : a[i];
    const y = b[i] === 'U' ? 'T' : b[i];
    if (x === y || !'ACGT'.includes(x) || !'ACGT'.includes(y)) continue;
    const sameClass = (PURINES.has(x) && PURINES.has(y)) || (PYRIMIDINES.has(x) && PYRIMIDINES.has(y));
    if (sameClass) transitions++;
    else transversions++;
  }
  return { transitions, transversions, ratio: transversions === 0 ? null : transitions / transversions };
}
