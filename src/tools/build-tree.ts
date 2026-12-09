import type { ToolInfo } from './types';

export const buildTreeTool: ToolInfo = {
  id: 'build-tree',
  name: 'Build Tree',
  category: 'Phylogeny',
  description:
    'Builds a tree from aligned sequences of equal length and gives it in Newick format with branch lengths. Neighbour-joining gives an unrooted tree; UPGMA assumes a constant rate of change and gives a rooted one. This is a quick sketch, not a substitute for a maximum-likelihood tool such as IQ-TREE.',
  input: 'sequence',
  output: 'tree',
  options: [
    {
      id: 'method',
      label: 'Method',
      type: 'select',
      choices: [
        { value: 'nj', label: 'Neighbour-joining' },
        { value: 'upgma', label: 'UPGMA' },
      ],
      default: 'nj',
    },
    {
      id: 'model',
      label: 'Distance',
      type: 'select',
      choices: [
        { value: 'p', label: 'p-distance' },
        { value: 'jc', label: 'Jukes-Cantor' },
      ],
      default: 'jc',
    },
  ],
  load: () => import('./build-tree.run'),
};
