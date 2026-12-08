import type { ToolInfo } from './types';
import { GENETIC_CODES } from '../core/tables/codons';

export const translateTool: ToolInfo = {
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
  stream: { separator: '\n' },
  load: () => import('./translate.run'),
};
