import { GENETIC_CODES } from '../tables/codons';
import { MT_FEATURES, RCRS_LENGTH, RCRS_SEQUENCE } from './reference.generated';
import type { MtFeature } from './types';

export { MT_FEATURES, RCRS_LENGTH, RCRS_SEQUENCE };

/** The rCRS keeps the historical numbering of the first reference, so position 3107 is a placeholder N. */
export const PLACEHOLDER_POSITION = 3107;

export type EffectKind = 'synonymous' | 'missense' | 'nonsense' | 'stop lost' | 'stop codon' | 'frameshift' | 'in-frame indel';

export interface ProteinEffect {
  gene: string;
  kind: EffectKind;
  /** Codon number counted from 1, when the change is inside a whole codon. */
  codon?: number;
  /** For example "Ala → Thr" (one-letter codes: A → T). */
  change?: string;
}

const COMPLEMENT: Record<string, string> = { A: 'T', C: 'G', G: 'C', T: 'A' };
const mito = GENETIC_CODES.vertebrateMito.codons;

export const refBase = (position: number): string | undefined => RCRS_SEQUENCE[position - 1];

export function featuresAt(position: number): MtFeature[] {
  return MT_FEATURES.filter((feature) => feature.ranges.some(([start, end]) => position >= start && position <= end));
}

/** Where a position lies, for example "MT-ND1" or "MT-ATP8, MT-ATP6" (overlapping genes). Empty when between genes. */
export const locusNames = (position: number): string[] => featuresAt(position).map((feature) => feature.name);

function cdsOffset(feature: MtFeature, position: number): number {
  const [start, end] = feature.ranges[0];
  return feature.strand === '+' ? position - start : end - position;
}

/** The effect of a single-base change inside one protein-coding gene (genetic code 2). */
function substitutionEffect(feature: MtFeature, position: number, alt: string): ProteinEffect {
  const [start, end] = feature.ranges[0];
  const length = end - start + 1;
  const offset = cdsOffset(feature, position);
  const codonIndex = Math.floor(offset / 3);
  const wholeCodons = Math.floor(length / 3);
  // Some genes end in a partial stop codon (T or TA) that the cell completes by adding a poly-A tail.
  if (codonIndex >= wholeCodons) return { gene: feature.name, kind: 'stop codon', codon: codonIndex + 1 };

  const codonStart = feature.strand === '+' ? start + codonIndex * 3 : end - codonIndex * 3 - 2;
  const forward = RCRS_SEQUENCE.slice(codonStart - 1, codonStart + 2);
  const codon = feature.strand === '+' ? forward : [...forward].reverse().map((base) => COMPLEMENT[base] ?? base).join('');
  const inCodon = offset % 3;
  const newBase = feature.strand === '+' ? alt : (COMPLEMENT[alt] ?? alt);
  const changed = codon.slice(0, inCodon) + newBase + codon.slice(inCodon + 1);

  const before = mito[codon];
  const after = mito[changed];
  if (before === undefined || after === undefined) return { gene: feature.name, kind: 'missense', codon: codonIndex + 1 };
  const change = `${before === '*' ? 'Stop' : before} → ${after === '*' ? 'Stop' : after}`;
  const kind: EffectKind = before === after ? 'synonymous' : after === '*' ? 'nonsense' : before === '*' ? 'stop lost' : 'missense';
  return { gene: feature.name, kind, codon: codonIndex + 1, change };
}

/** Protein effects of a variant, one per protein-coding gene it falls in (ATP8/ATP6 and ND4L/ND4 overlap). */
export function proteinEffects(position: number, ref: string, alt: string): ProteinEffect[] {
  const genes = featuresAt(position).filter((feature) => feature.kind === 'protein');
  const isBase = (value: string) => /^[ACGT]$/.test(value);
  if (isBase(ref) && isBase(alt)) return genes.map((gene) => substitutionEffect(gene, position, alt));
  const sizeChange = Math.abs(alt.length - ref.length);
  if (sizeChange === 0 || !/^[ACGT]+$/.test(ref) || !/^[ACGT]+$/.test(alt)) return [];
  return genes.map((gene) => ({ gene: gene.name, kind: sizeChange % 3 === 0 ? 'in-frame indel' : 'frameshift' }));
}

export function describeEffect(effect: ProteinEffect): string {
  const where = effect.codon ? ` (codon ${effect.codon})` : '';
  if (effect.kind === 'stop codon') return `${effect.gene}: end of the gene, in the stop codon${where}`;
  if (effect.change) return `${effect.gene}: ${effect.kind}, ${effect.change}${where}`;
  return `${effect.gene}: ${effect.kind}${where}`;
}
