import type { ToolInfo } from './types';

export const filterRecordsTool: ToolInfo = {
  id: 'filter-records',
  name: 'Filter Sequences',
  category: 'Sequence',
  description:
    'Keeps the FASTA or FASTQ records you want, like SeqKit: by length, by text or a regular expression in the header, without duplicate sequences, a random fraction (the same seed gives the same sample) or only the first ones. Steps run in that order. The output stays in the input format with the original headers, unless you convert FASTQ to FASTA; FASTA is rewrapped at 60 letters a line.',
  input: 'any',
  output: 'same',
  options: [
    { id: 'minLength', label: 'Minimum length', type: 'number', default: 0, min: 0, max: 1_000_000_000 },
    { id: 'maxLength', label: 'Maximum length (0 for no limit)', type: 'number', default: 0, min: 0, max: 1_000_000_000 },
    { id: 'pattern', label: 'Header contains', type: 'text', default: '', placeholder: 'e.g. chr1' },
    { id: 'regex', label: 'Use a regular expression', type: 'checkbox', default: false },
    { id: 'unique', label: 'Remove duplicate sequences', type: 'checkbox', default: false },
    { id: 'fraction', label: 'Random fraction to keep', type: 'number', default: 1, min: 0, max: 1 },
    { id: 'seed', label: 'Random seed', type: 'number', default: 11, min: 0, max: 4_294_967_295 },
    { id: 'first', label: 'Keep only the first (0 for all)', type: 'number', default: 0, min: 0, max: 1_000_000_000 },
    { id: 'toFasta', label: 'Convert FASTQ to FASTA', type: 'checkbox', default: false },
  ],
  stream: { separator: '\n', emptyMessage: 'No records passed the filters.' },
  load: () => import('./filter-records.run'),
};
