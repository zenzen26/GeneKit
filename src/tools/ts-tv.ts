import type { ToolInfo } from './types';

export const tsTvTool: ToolInfo = {
  id: 'ts-tv',
  name: 'Transitions and Transversions',
  category: 'Alignment',
  description:
    'Counts transitions (A↔G, C↔T) and transversions between two sequences of equal length, and their ratio. Positions with ambiguous bases are skipped. Paste two FASTA records.',
  input: 'nucleotide',
  output: 'report',
  load: () => import('./ts-tv.run'),
};
