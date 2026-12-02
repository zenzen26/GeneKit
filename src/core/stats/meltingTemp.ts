import { NEAREST_NEIGHBOR } from '../tables/nearestNeighbor';
import { complement } from '../sequence/strand';

const GAS_CONSTANT = 1.987;

function checkOligo(sequence: string, minLength: number): string {
  const dna = sequence.toUpperCase().replaceAll('U', 'T');
  if (dna.length < minLength) throw new Error(`The sequence needs at least ${minLength} bases.`);
  const bad = [...new Set([...dna].filter((c) => !'ACGT'.includes(c)))];
  if (bad.length) throw new Error(`Only A, C, G and T are allowed, but the sequence contains ${bad.sort().join(', ')}.`);
  return dna;
}

export function tmWallace(sequence: string): number {
  const dna = checkOligo(sequence, 1);
  let total = 0;
  for (const base of dna) total += base === 'A' || base === 'T' ? 2 : 4;
  return total;
}

export interface NearestNeighborOptions {
  sodiumMm?: number;
  oligoNm?: number;
}

function lookup(key: string): readonly [number, number] {
  const reversed = key.split('').reverse().join('');
  const found = NEAREST_NEIGHBOR[key] ?? NEAREST_NEIGHBOR[reversed];
  if (!found) throw new Error(`No nearest-neighbour value for ${key}.`);
  return found;
}

export function tmNearestNeighbor(sequence: string, { sodiumMm = 50, oligoNm = 25 }: NearestNeighborOptions = {}): number {
  const dna = checkOligo(sequence, 2);
  if (!(sodiumMm > 0)) throw new Error('Sodium concentration must be above 0.');
  if (!(oligoNm > 0)) throw new Error('Oligo concentration must be above 0.');

  let deltaH = 0;
  let deltaS = 0;
  const add = ([h, s]: readonly [number, number], times = 1) => {
    deltaH += h * times;
    deltaS += s * times;
  };

  add(NEAREST_NEIGHBOR.init);
  add(/[GC]/.test(dna) ? NEAREST_NEIGHBOR['init_oneG/C'] : NEAREST_NEIGHBOR['init_allA/T']);
  if (dna.startsWith('T')) add(NEAREST_NEIGHBOR['init_5T/A']);
  if (dna.endsWith('A')) add(NEAREST_NEIGHBOR['init_5T/A']);

  const ends = dna[0] + dna[dna.length - 1];
  const terminalAt = [...ends].filter((c) => c === 'A' || c === 'T').length;
  add(NEAREST_NEIGHBOR['init_A/T'], terminalAt);
  add(NEAREST_NEIGHBOR['init_G/C'], 2 - terminalAt);

  const partner = complement(dna, 'dna');
  for (let i = 0; i < dna.length - 1; i++) add(lookup(`${dna.slice(i, i + 2)}/${partner.slice(i, i + 2)}`));

  deltaS += 0.368 * (dna.length - 1) * Math.log(sodiumMm / 1000);
  const k = (oligoNm - oligoNm / 2) * 1e-9;
  return (1000 * deltaH) / (deltaS + GAS_CONSTANT * Math.log(k)) - 273.15;
}
