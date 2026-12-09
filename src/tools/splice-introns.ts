import type { ToolInfo } from './types';

export const spliceIntronsTool: ToolInfo = {
  id: 'splice-introns',
  name: 'Splice Introns',
  category: 'Central Dogma',
  description:
    'Removes introns to leave the exons. Either paste the gene as the first FASTA record and the introns as the records after it, or paste one sequence and enter the position ranges to remove (1-based, such as 10-25, 40-60).',
  input: 'nucleotide',
  output: 'nucleotide',
  options: [{ id: 'ranges', label: 'Ranges to remove', type: 'text', default: '', placeholder: '10-25, 40-60' }],
  load: () => import('./splice-introns.run'),
};
