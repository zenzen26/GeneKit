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
  /** Magnesium, mM. Used by the Owczarzy 2008 correction only. */
  magnesiumMm?: number;
  /** dNTPs, mM: they bind magnesium, lowering the free Mg²⁺. Owczarzy 2008 only. */
  dntpMm?: number;
  /** Both strands at this concentration (nM): sets primerNm and templateNm together, as Biopython's default does. */
  oligoNm?: number;
  /** The more concentrated strand, nM (Biopython dnac1). In PCR this is the primer. */
  primerNm?: number;
  /** The less concentrated strand, nM (Biopython dnac2). In PCR the template is negligible: 0. */
  templateNm?: number;
  /**
   * 5: SantaLucia 1998, sodium only, applied to ΔS (Biopython's default).
   * 7: Owczarzy et al. 2008, sodium plus magnesium and dNTPs, applied to 1/Tm (Biopython saltcorr=7).
   */
  saltCorrection?: 5 | 7;
}

/** Owczarzy et al. 2008 (Biochemistry 47:5336), as in Biopython's salt_correction(method=7): a correction to 1/Tm. */
function owczarzy2008(dna: string, sodiumMm: number, magnesiumMm: number, dntpMm: number): number {
  const mon = sodiumMm * 1e-3;
  let mg = magnesiumMm * 1e-3;
  const gc = [...dna].filter((c) => c === 'G' || c === 'C').length / dna.length;
  if (dntpMm > 0) {
    // Free Mg²⁺ after dNTPs bind it (dissociation constant 3 × 10⁴).
    const dntps = dntpMm * 1e-3;
    const ka = 3e4;
    mg = (-(ka * dntps - ka * mg + 1) + Math.sqrt((ka * dntps - ka * mg + 1) ** 2 + 4 * ka * mg)) / (2 * ka);
  }
  let [a, b, c, d, e, f, g] = [3.92, -0.911, 6.26, 1.42, -48.2, 52.5, 8.31];
  if (sodiumMm > 0) {
    const ratio = Math.sqrt(mg) / mon;
    // Monovalent ions dominate: Owczarzy 2004.
    if (ratio < 0.22) return (4.29 * gc - 3.95) * 1e-5 * Math.log(mon) + 9.4e-6 * Math.log(mon) ** 2;
    if (ratio < 6) {
      a = 3.92 * (0.843 - 0.352 * Math.sqrt(mon) * Math.log(mon));
      d = 1.42 * (1.279 - 4.03e-3 * Math.log(mon) - 8.03e-3 * Math.log(mon) ** 2);
      g = 8.31 * (0.486 - 0.258 * Math.log(mon) + 5.25e-3 * Math.log(mon) ** 3);
    }
  }
  if (!(mg > 0)) throw new Error('With no sodium, the Owczarzy 2008 correction needs magnesium above 0.');
  const lnMg = Math.log(mg);
  return (a + b * lnMg + gc * (c + d * lnMg) + (1 / (2 * (dna.length - 1))) * (e + f * lnMg + g * lnMg ** 2)) * 1e-5;
}

function lookup(key: string): readonly [number, number] {
  const reversed = key.split('').reverse().join('');
  const found = NEAREST_NEIGHBOR[key] ?? NEAREST_NEIGHBOR[reversed];
  if (!found) throw new Error(`No nearest-neighbour value for ${key}.`);
  return found;
}

export function tmNearestNeighbor(sequence: string, options: NearestNeighborOptions = {}): number {
  const { sodiumMm = 50, magnesiumMm = 0, dntpMm = 0, oligoNm = 25, saltCorrection = 5 } = options;
  const primerNm = options.primerNm ?? oligoNm;
  const templateNm = options.templateNm ?? oligoNm;
  const dna = checkOligo(sequence, 2);
  if (saltCorrection === 5 && !(sodiumMm > 0)) throw new Error('Sodium concentration must be above 0.');
  if (sodiumMm < 0 || magnesiumMm < 0 || dntpMm < 0) throw new Error('Concentrations cannot be negative.');
  if (!(primerNm > 0) || templateNm < 0) throw new Error('Oligo concentration must be above 0.');
  if (!(primerNm > templateNm / 2)) throw new Error('The primer concentration must be more than half the template concentration.');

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

  if (saltCorrection === 5) deltaS += 0.368 * (dna.length - 1) * Math.log(sodiumMm / 1000);
  const k = (primerNm - templateNm / 2) * 1e-9;
  const tm = (1000 * deltaH) / (deltaS + GAS_CONSTANT * Math.log(k)) - 273.15;
  return saltCorrection === 7 ? 1 / (1 / (tm + 273.15) + owczarzy2008(dna, sodiumMm, magnesiumMm, dntpMm)) - 273.15 : tm;
}
