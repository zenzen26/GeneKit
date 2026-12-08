import type { ToolInfo } from './types';

export const proteinMassTool: ToolInfo = {
  id: 'protein-mass',
  name: 'Protein Mass',
  category: 'Central Dogma',
  description: 'Calculates the average molecular mass of a protein in daltons. A trailing stop (*) is ignored.',
  input: 'protein',
  output: 'report',
  stream: { separator: '\n\n' },
  load: () => import('./protein-mass.run'),
};
