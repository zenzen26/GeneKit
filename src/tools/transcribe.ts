import type { ToolInfo } from './types';

export const transcribeTool: ToolInfo = {
  id: 'transcribe',
  name: 'Transcribe',
  category: 'Central Dogma',
  description: 'Converts the coding strand of DNA to RNA (T → U), or RNA back to DNA (U → T).',
  input: 'nucleotide',
  output: 'nucleotide',
  options: [
    {
      id: 'direction',
      label: 'Direction',
      type: 'select',
      choices: [
        { value: 'dna-to-rna', label: 'DNA → RNA' },
        { value: 'rna-to-dna', label: 'RNA → DNA' },
      ],
      default: 'dna-to-rna',
    },
  ],
  stream: { separator: '\n' },
  maxTextChars: 50 * 1024 * 1024,
  load: () => import('./transcribe.run'),
};
