import type { ToolInfo } from './types';

export const kmerCountsTool: ToolInfo = {
  id: 'kmer-counts',
  name: 'K-mer Counts',
  category: 'Motifs',
  description: 'Counts every overlapping substring of length k and lists the most frequent ones.',
  input: 'nucleotide',
  output: 'report',
  options: [
    { id: 'k', label: 'k', type: 'number', default: 3, min: 1, max: 12 },
    { id: 'top', label: 'Show Top', type: 'number', default: 20, min: 1, max: 1000 },
  ],
  stream: { separator: '\n\n' },
  load: () => import('./kmer-counts.run'),
};
