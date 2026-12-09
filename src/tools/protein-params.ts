import type { ToolInfo } from './types';

export const proteinParamsTool: ToolInfo = {
  id: 'protein-params',
  name: 'Protein Parameters',
  category: 'Central Dogma',
  description:
    'Reports what ExPASy ProtParam does: masses, theoretical pI, extinction coefficients, instability index, GRAVY, aromaticity and amino acid composition. A trailing stop (*) is ignored.',
  input: 'protein',
  output: 'report',
  fixedWidth: true,
  stream: { separator: '\n\n' },
  load: () => import('./protein-params.run'),
};
