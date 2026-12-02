import { profileMatrix } from '../core/stats/profile';
import { readFastaRecords } from './applyToRecords';
import type { Tool } from './types';

export const consensusProfileTool: Tool = {
  id: 'consensus-profile',
  name: 'Consensus and Profile',
  category: 'Alignment',
  description:
    'Builds a profile matrix (the count of each base at each position) and the consensus sequence from two or more sequences of equal length. Ties go to the first base in A, C, G, T order. Paste FASTA records.',
  input: 'any',
  output: 'report',
  fixedWidth: true,
  run: (input) => {
    const { counts, consensus } = profileMatrix(readFastaRecords(input, 2).map((record) => record.sequence));
    const rows = (['A', 'C', 'G', 'T'] as const).map((base) => `${base}: ${counts[base].join(' ')}`);
    return [`Consensus: ${consensus}`, ...rows].join('\n');
  },
};
