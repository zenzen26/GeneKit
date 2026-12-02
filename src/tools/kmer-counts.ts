import { kmerCounts } from '../core/motifs/kmers';
import { applyToRecords } from './applyToRecords';
import { formatInteger, formatPercent } from '../lib/format';
import type { Tool } from './types';

export const kmerCountsTool: Tool = {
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
  run: (input, options) =>
    applyToRecords(
      input,
      (sequence) => {
        const counts = kmerCounts(sequence, Number(options.k));
        if (counts.length === 0) return `The sequence is shorter than ${options.k} bases.`;
        const total = counts.reduce((sum, [, n]) => sum + n, 0);
        const rows = counts
          .slice(0, Number(options.top))
          .map(([kmer, n]) => `${kmer}\t${formatInteger(n)}\t${formatPercent(n / total)}`);
        return [`${formatInteger(counts.length)} distinct, ${formatInteger(total)} total`, 'K-mer\tCount\tShare', ...rows].join('\n');
      },
      'report',
    ),
};
