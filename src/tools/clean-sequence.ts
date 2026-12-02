import { applyToRecords } from './applyToRecords';
import type { Tool } from './types';

export const cleanSequenceTool: Tool = {
  id: 'clean-sequence',
  name: 'Clean Sequence',
  category: 'Sequence',
  description: 'Removes whitespace and digits and uppercases. FASTA input is cleaned record by record.',
  input: 'any',
  output: 'any',
  run: (input) => applyToRecords(input, (sequence) => sequence, 'fasta'),
};
