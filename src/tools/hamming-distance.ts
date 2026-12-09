import type { ToolInfo } from './types';

export const hammingDistanceTool: ToolInfo = {
  id: 'hamming-distance',
  name: 'Hamming Distance',
  category: 'Alignment',
  description: 'Counts the positions where two sequences of equal length differ. Paste two FASTA records.',
  input: 'sequence',
  output: 'report',
  load: () => import('./hamming-distance.run'),
};
