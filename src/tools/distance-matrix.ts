import type { ToolInfo } from './types';

export const distanceMatrixTool: ToolInfo = {
  id: 'distance-matrix',
  name: 'Distance Matrix',
  category: 'Phylogeny',
  description:
    'Pairwise distances between aligned sequences of equal length. p-distance is the share of differing sites; Jukes-Cantor corrects it for repeated changes at the same site. Gaps and ambiguous bases are skipped. The result is tab-separated, so it pastes into a spreadsheet.',
  input: 'sequence',
  output: 'report',
  fixedWidth: true,
  options: [
    {
      id: 'model',
      label: 'Distance',
      type: 'select',
      choices: [
        { value: 'p', label: 'p-distance' },
        { value: 'jc', label: 'Jukes-Cantor' },
      ],
      default: 'p',
    },
  ],
  load: () => import('./distance-matrix.run'),
};
