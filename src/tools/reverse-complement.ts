import type { ToolInfo } from './types';

export const reverseComplementTool: ToolInfo = {
  id: 'reverse-complement',
  name: 'Reverse Complement',
  category: 'Sequence',
  description: 'Reverse, complement, or both. Handles IUPAC ambiguity codes and keeps letter case.',
  input: 'nucleotide',
  output: 'nucleotide',
  options: [
    { id: 'complement', label: 'Complement', type: 'checkbox', default: true },
    { id: 'reverse', label: 'Reverse', type: 'checkbox', default: true },
    {
      id: 'alphabet',
      label: 'Alphabet',
      type: 'select',
      choices: [
        { value: 'auto', label: 'Auto-detect (RNA if it has U)' },
        { value: 'dna', label: 'DNA' },
        { value: 'rna', label: 'RNA' },
      ],
      default: 'auto',
    },
  ],
  stream: { separator: '\n' },
  load: () => import('./reverse-complement.run'),
};
