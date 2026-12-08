import { kmerCounts } from '../core/motifs/kmers';
import { applyToRecords } from './applyToRecords';
import { formatInteger, formatPercent } from '../lib/format';
import type { ToolRun } from './types';

export const run: ToolRun = (input, options) =>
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
  );
