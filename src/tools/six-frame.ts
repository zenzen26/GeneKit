import type { ToolInfo } from './types';
import { GENETIC_CODES } from '../core/tables/codons';

export const sixFrameTool: ToolInfo = {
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
  stream: { separator: '\n\n' },
  load: () => import('./six-frame.run'),
};
