import type { ToolInfo } from './types';

export const newickInfoTool: ToolInfo = {
  id: 'newick-info',
  name: 'Newick Info',
  category: 'Phylogeny',
  description:
    'Checks a tree in Newick format and reports its leaves, its total branch length and the distance between every pair of leaves. A branch without a length counts as zero.',
  input: 'tree',
  output: 'report',
  fixedWidth: true,
  load: () => import('./newick-info.run'),
};
