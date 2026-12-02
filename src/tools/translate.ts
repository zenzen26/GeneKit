import { GENETIC_CODES, type GeneticCodeKey } from '../core/tables/codons';
import { translate } from '../core/translate/translate';
import { applyToRecords } from './applyToRecords';
import type { Tool } from './types';

export const translateTool: Tool = {
  id: 'translate',
  name: 'Translate',
  category: 'Central Dogma',
  description: 'Translates DNA or RNA into protein in frame 1. Trailing bases that do not make a codon are ignored.',
  input: 'nucleotide',
  output: 'protein',
  options: [
    {
      id: 'code',
      label: 'Genetic Code',
      type: 'select',
      choices: Object.entries(GENETIC_CODES).map(([value, { id, name }]) => ({ value, label: `${id}. ${name}` })),
      default: 'standard',
    },
    { id: 'toStop', label: 'Stop at first stop codon', type: 'checkbox', default: false },
  ],
  run: (input, options) =>
    applyToRecords(
      input,
      (sequence) => translate(sequence, { code: options.code as GeneticCodeKey, toStop: options.toStop === true }),
      'fasta',
    ),
};
