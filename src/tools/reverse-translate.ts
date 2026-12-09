import type { ToolInfo } from './types';
import { GENETIC_CODES } from '../core/tables/codons';

export const reverseTranslateTool: ToolInfo = {
  id: 'reverse-translate',
  name: 'Reverse Translate',
  category: 'Central Dogma',
  description:
    'Turns a protein back into DNA as one degenerate (IUPAC) codon per amino acid, covering every codon that could encode it. Leucine, arginine, serine and stop cannot be written exactly, so the header lists those positions.',
  input: 'protein',
  output: 'nucleotide',
  options: [
    {
      id: 'code',
      label: 'Genetic Code',
      type: 'select',
      choices: Object.entries(GENETIC_CODES).map(([value, { id, name }]) => ({ value, label: `${id}. ${name}` })),
      default: 'standard',
    },
  ],
  stream: { separator: '\n' },
  load: () => import('./reverse-translate.run'),
};
