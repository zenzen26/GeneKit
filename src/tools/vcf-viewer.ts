import type { ToolInfo } from './types';

export const vcfViewerTool: ToolInfo = {
  id: 'vcf-viewer',
  name: 'VCF Viewer',
  category: 'Formats',
  description:
    'Turns a VCF into a readable table and filters it. Depth and allele fraction come from the INFO column (DP, AF), or from the first sample (DP, AF, VAF, HF). A variant that lacks a field you filter on is left out. Set a number to 0 to switch that filter off.',
  input: 'any',
  output: 'report',
  fixedWidth: true,
  options: [
    { id: 'passOnly', label: 'PASS only', type: 'checkbox', default: false },
    { id: 'minQual', label: 'Minimum QUAL', type: 'number', default: 0, min: 0, max: 1000000 },
    { id: 'minDepth', label: 'Minimum depth', type: 'number', default: 0, min: 0, max: 1000000 },
    { id: 'minAf', label: 'Minimum allele fraction', type: 'number', default: 0, min: 0, max: 1 },
    { id: 'maxAf', label: 'Maximum allele fraction', type: 'number', default: 1, min: 0, max: 1 },
    {
      id: 'type',
      label: 'Type',
      type: 'select',
      choices: [
        { value: 'all', label: 'All variants' },
        { value: 'snv', label: 'SNVs only' },
        { value: 'indel', label: 'Indels only' },
      ],
      default: 'all',
    },
    { id: 'chrom', label: 'Chromosome', type: 'text', default: '', placeholder: 'chrM' },
    { id: 'maxRows', label: 'Rows to show', type: 'number', default: 100, min: 1, max: 10000 },
  ],
  load: () => import('./vcf-viewer.run'),
};
