import type { ToolInfo } from './types';

export const pairwiseAlignmentTool: ToolInfo = {
  id: 'pairwise-alignment',
  name: 'Pairwise Alignment',
  category: 'Alignment',
  description:
    'Aligns two sequences with a simple match, mismatch and linear gap score: global (Needleman-Wunsch), local (Smith-Waterman), fitting (the second sequence aligned inside the first, with no penalty for the first sequence overhanging) or overlap (overhang free at both ends, for joining reads). Paste two FASTA records.',
  input: 'sequence',
  output: 'report',
  fixedWidth: true,
  options: [
    {
      id: 'mode',
      label: 'Mode',
      type: 'select',
      choices: [
        { value: 'global', label: 'Global (end to end)' },
        { value: 'local', label: 'Local (best matching region)' },
        { value: 'fit', label: 'Fitting (second sequence inside the first)' },
        { value: 'overlap', label: 'Overlap (free ends on both)' },
      ],
      default: 'global',
    },
    { id: 'match', label: 'Match', type: 'number', default: 2, min: -100, max: 100 },
    { id: 'mismatch', label: 'Mismatch', type: 'number', default: -1, min: -100, max: 100 },
    { id: 'gap', label: 'Gap', type: 'number', default: -2, min: -100, max: 100 },
  ],
  load: () => import('./pairwise-alignment.run'),
};
