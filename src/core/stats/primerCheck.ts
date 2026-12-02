import { gcContent } from '../sequence/composition';
import { tmNearestNeighbor, type NearestNeighborOptions } from './meltingTemp';

export interface PrimerCheck {
  name: string;
  ok: boolean;
  detail: string;
}

export interface PrimerReport {
  length: number;
  gcFraction: number;
  tm: number;
  checks: PrimerCheck[];
}

export function longestRun(sequence: string): number {
  let longest = 0;
  let run = 0;
  for (let i = 0; i < sequence.length; i++) {
    run = i > 0 && sequence[i] === sequence[i - 1] ? run + 1 : 1;
    if (run > longest) longest = run;
  }
  return longest;
}

export function checkPrimer(sequence: string, options: NearestNeighborOptions = {}): PrimerReport {
  const dna = sequence.toUpperCase().replaceAll('U', 'T');
  const tm = tmNearestNeighbor(dna, options);
  const gcFraction = gcContent(dna);
  const clamp = [...dna.slice(-5)].filter((c) => c === 'G' || c === 'C').length;
  const run = longestRun(dna);

  const checks: PrimerCheck[] = [
    { name: 'Length 18 to 30', ok: dna.length >= 18 && dna.length <= 30, detail: `${dna.length} bases` },
    { name: 'GC content 40% to 60%', ok: gcFraction >= 0.4 && gcFraction <= 0.6, detail: `${(gcFraction * 100).toFixed(1)}%` },
    { name: "3' end has 1 to 3 G or C in the last 5 bases", ok: clamp >= 1 && clamp <= 3, detail: `${clamp} of the last ${Math.min(5, dna.length)}` },
    { name: 'No run of 4 or more identical bases', ok: run < 4, detail: `longest run is ${run}` },
    { name: 'Tm 50 to 65 °C', ok: tm >= 50 && tm <= 65, detail: `${tm.toFixed(1)} °C` },
  ];
  return { length: dna.length, gcFraction, tm, checks };
}
