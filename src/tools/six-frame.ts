import { GENETIC_CODES, type GeneticCodeKey } from '../core/tables/codons';
import { sixFrame } from '../core/translate/sixFrame';
import { applyToRecords } from './applyToRecords';
import type { Tool } from './types';

export const sixFrameTool: Tool = {
  id: 'six-frame',
  maxTextChars: 20 * 1024 * 1024,
  name: 'Six-Frame Translation',
  category: 'Central Dogma',
  description: 'Translates all three forward and three reverse-strand reading frames. Stop codons show as *.',
  input: 'nucleotide',
  output: 'report',
  options: [
    {
      id: 'code',
      label: 'Genetic Code',
      type: 'select',
      choices: Object.entries(GENETIC_CODES).map(([value, { id, name }]) => ({ value, label: `${id}. ${name}` })),
      default: 'standard',
    },
  ],
  run: (input, options) =>
    applyToRecords(
      input,
      (sequence) =>
        sixFrame(sequence, options.code as GeneticCodeKey)
          .map(({ frame, protein }) => `Frame ${frame > 0 ? '+' : ''}${frame}: ${protein || '(too short)'}`)
          .join('\n'),
      'report',
    ),
};
