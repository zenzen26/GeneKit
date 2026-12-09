import type { ToolInfo } from './types';

export const genbankConvertTool: ToolInfo = {
  id: 'genbank-convert',
  name: 'GenBank Convert',
  category: 'Formats',
  description:
    'Reads a GenBank file and gives you its sequence as FASTA, a table of its features, or the proteins encoded by its CDS features (from the /translation qualifier, or translated from the sequence).',
  input: 'genbank',
  output: 'sequence',
  fixedWidth: true,
  options: [
    {
      id: 'output',
      label: 'Output',
      type: 'select',
      choices: [
        { value: 'fasta', label: 'Sequence as FASTA' },
        { value: 'features', label: 'Feature table' },
        { value: 'proteins', label: 'CDS proteins as FASTA' },
      ],
      default: 'fasta',
    },
    { id: 'featureType', label: 'Feature type (table only)', type: 'text', default: '', placeholder: 'CDS' },
  ],
  load: () => import('./genbank-convert.run'),
};
