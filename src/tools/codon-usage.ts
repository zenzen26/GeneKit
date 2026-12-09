import type { ToolInfo } from './types';
import { GENETIC_CODES } from '../core/tables/codons';

export const codonUsageTool: ToolInfo = {
  id: 'codon-usage',
  name: 'Codon Usage',
  category: 'Central Dogma',
  description:
    'Reads each coding sequence in frame 1 and counts its 64 codons, with per-thousand frequency and RSCU, GC at each codon position, and the Codon Adaptation Index against highly expressed E. coli genes (Sharp & Li 1987).',
  input: 'nucleotide',
  output: 'report',
  options: [
    {
      id: 'code',
      label: 'Genetic Code',
      type: 'select',
      choices: Object.entries(GENETIC_CODES).map(([value, { id, name }]) => ({ value, label: `${id}. ${name}` })),
      default: 'standard',
    },
  ],
  stream: { separator: '\n\n' },
  load: () => import('./codon-usage.run'),
};
