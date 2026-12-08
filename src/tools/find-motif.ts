import type { ToolInfo } from './types';

export const findMotifTool: ToolInfo = {
  id: 'find-motif',
  name: 'Find Motif',
  category: 'Motifs',
  description:
    'Finds every occurrence of a motif, including overlapping ones, optionally allowing a few mismatches (useful for checking where a primer could bind). Use IUPAC codes for ambiguity, such as R for A or G, Y for C or T, N for any base. An ambiguous base in your sequence counts as a mismatch.',
  input: 'nucleotide',
  output: 'report',
  options: [
    { id: 'pattern', label: 'Motif', type: 'text', default: '', placeholder: 'GAATTC or RAATTY' },
    { id: 'mismatches', label: 'Allowed mismatches', type: 'number', default: 0, min: 0, max: 10 },
    { id: 'bothStrands', label: 'Search both strands', type: 'checkbox', default: false },
  ],
  stream: { separator: '\n\n' },
  load: () => import('./find-motif.run'),
};
