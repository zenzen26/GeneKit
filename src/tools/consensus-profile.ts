import type { ToolInfo } from './types';

export const consensusProfileTool: ToolInfo = {
  id: 'consensus-profile',
  name: 'Consensus and Profile',
  category: 'Alignment',
  description:
    'Builds a profile matrix (the count of each base at each position) and the consensus sequence from two or more sequences of equal length. Ties go to the first base in A, C, G, T order. Paste FASTA records.',
  input: 'sequence',
  output: 'report',
  fixedWidth: true,
  load: () => import('./consensus-profile.run'),
};
