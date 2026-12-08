import type { ToolInfo } from './types';
import { GENETIC_CODES } from '../core/tables/codons';

export const orfFinderTool: ToolInfo = {
  id: 'orf-finder',
  name: 'ORF Finder',
  category: 'Central Dogma',
  description:
    'Finds open reading frames on both strands, from a start codon to the next stop, and outputs their proteins as FASTA. Coordinates are 1-based on the forward strand.',
  input: 'nucleotide',
  output: 'protein',
  options: [
    { id: 'minLength', label: 'Minimum Length (aa)', type: 'number', default: 30, min: 1, max: 100000 },
    {
      id: 'code',
      label: 'Genetic Code',
      type: 'select',
      choices: Object.entries(GENETIC_CODES).map(([value, { id, name }]) => ({ value, label: `${id}. ${name}` })),
      default: 'standard',
    },
    { id: 'alternativeStarts', label: 'Allow alternative start codons', type: 'checkbox', default: false },
  ],
  stream: { separator: '\n', emptyMessage: 'No ORFs found. Try a lower minimum length.' },
  maxTextChars: 50 * 1024 * 1024,
  load: () => import('./orf-finder.run'),
};
