import type { ToolInfo } from './types';

export const hardyWeinbergTool: ToolInfo = {
  id: 'hardy-weinberg',
  name: 'Carrier Frequency',
  category: 'Genetics',
  description:
    'Hardy-Weinberg calculator for a recessive condition. Enter one frequency (such as 1/2500, 1 in 2500, 0.04% or 0.0004) and choose what it is; you get the others. It assumes an autosomal recessive condition, random mating and no selection, so treat it as an estimate for a whole population, not for one family.',
  input: 'counts',
  output: 'report',
  options: [
    {
      id: 'known',
      label: 'The number is the',
      type: 'select',
      choices: [
        { value: 'affected', label: 'Frequency of affected people' },
        { value: 'carrier', label: 'Frequency of carriers' },
        { value: 'allele', label: 'Frequency of the disease allele' },
      ],
      default: 'affected',
    },
  ],
  load: () => import('./hardy-weinberg.run'),
};
