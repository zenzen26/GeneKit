export type DistanceModel = 'p' | 'jc';

export interface DistanceMatrix {
  names: string[];
  values: (number | null)[][];
}

export function pDistance(a: string, b: string): number | null {
  let compared = 0;
  let different = 0;
  for (let i = 0; i < a.length; i++) {
    const x = a[i] === 'U' ? 'T' : a[i];
    const y = b[i] === 'U' ? 'T' : b[i];
    if (!'ACGT'.includes(x) || !'ACGT'.includes(y)) continue;
    compared++;
    if (x !== y) different++;
  }
  return compared === 0 ? null : different / compared;
}

export function jukesCantor(p: number | null): number | null {
  if (p === null || p >= 0.75) return null;
  return -0.75 * Math.log(1 - (4 / 3) * p) + 0;
}

export function distanceMatrix(names: readonly string[], sequences: readonly string[], model: DistanceModel): DistanceMatrix {
  if (sequences.length < 2) throw new Error('Provide at least two sequences.');
  const length = sequences[0].length;
  const odd = sequences.findIndex((s) => s.length !== length);
  if (odd !== -1) {
    throw new Error(`The sequences must be aligned to the same length: the first has ${length} characters but number ${odd + 1} has ${sequences[odd].length}.`);
  }
  const values = sequences.map((a) =>
    sequences.map((b) => {
      const p = a === b ? 0 : pDistance(a, b);
      return model === 'jc' ? jukesCantor(p) : p;
    }),
  );
  return { names: [...names], values };
}
