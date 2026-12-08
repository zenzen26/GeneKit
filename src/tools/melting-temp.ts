import type { ToolInfo } from './types';

export const meltingTempTool: ToolInfo = {
  id: 'melting-temp',
  name: 'Melting Temperature',
  category: 'Primers',
  description:
    'Estimates the Tm of a DNA oligo. Nearest-neighbour (Allawi and SantaLucia 1997, as in Biopython) is the one to use for primers; the Wallace rule is a quick estimate for very short oligos. Sodium only: magnesium is not modelled.',
  input: 'nucleotide',
  output: 'report',
  options: [
    {
      id: 'method',
      label: 'Method',
      type: 'select',
      choices: [
        { value: 'nn', label: 'Nearest-neighbour' },
        { value: 'wallace', label: 'Wallace rule' },
      ],
      default: 'nn',
    },
    { id: 'sodiumMm', label: 'Sodium (mM)', type: 'number', default: 50, min: 1, max: 2000 },
    { id: 'oligoNm', label: 'Oligo (nM)', type: 'number', default: 25, min: 1, max: 1000000 },
  ],
  maxTextChars: 50 * 1024 * 1024,
  load: () => import('./melting-temp.run'),
};
