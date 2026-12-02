import { reverseComplement } from '../sequence/strand';
import type { GeneticCodeKey } from '../tables/codons';
import { translate } from './translate';

export type Frame = 1 | 2 | 3 | -1 | -2 | -3;

export interface FrameTranslation {
  frame: Frame;
  protein: string;
}

export function sixFrame(sequence: string, code: GeneticCodeKey = 'standard'): FrameTranslation[] {
  const reverse = reverseComplement(sequence, 'dna');
  const offsets = [0, 1, 2] as const;
  return [
    ...offsets.map((o) => ({ frame: (o + 1) as Frame, protein: translate(sequence.slice(o), { code }) })),
    ...offsets.map((o) => ({ frame: -(o + 1) as Frame, protein: translate(reverse.slice(o), { code }) })),
  ];
}
