import type { ToolInfo } from './types';
import { ENZYMES } from '../core/tables/enzymes';

export const restrictionSitesTool: ToolInfo = {
  id: 'restriction-sites',
  name: 'Restriction Sites',
  category: 'Motifs',
  description:
    'Finds where common restriction enzymes cut. Positions are the base after which the top strand is cut, so EcoRI (G^AATTC) at the very start cuts after base 1.',
  input: 'nucleotide',
  output: 'report',
  options: [
    {
      id: 'enzyme',
      label: 'Enzyme',
      type: 'select',
      choices: [{ value: 'all', label: 'All common enzymes' }, ...ENZYMES.map(({ name }) => ({ value: name, label: name }))],
      default: 'all',
    },
  ],
  stream: { separator: '\n\n' },
  load: () => import('./restriction-sites.run'),
};
