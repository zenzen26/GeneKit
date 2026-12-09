import type { ToolInfo } from './types';

export const cleanSequenceTool: ToolInfo = {
  id: 'clean-sequence',
  name: 'Clean Sequence',
  category: 'Sequence',
  description: 'Removes whitespace and digits and uppercases. FASTA input is cleaned record by record.',
  input: 'any',
  output: 'same',
  stream: { separator: '\n' },
  load: () => import('./clean-sequence.run'),
};
