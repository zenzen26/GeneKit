import { BUFFER_OPTIONS } from './bufferOptions';
import type { ToolInfo } from './types';

export const meltingTempTool: ToolInfo = {
  id: 'melting-temp',
  name: 'Melting Temperature',
  category: 'Primers',
  description:
    'Estimates the Tm of a DNA oligo in a PCR buffer. Nearest-neighbour (Allawi and SantaLucia 1997, with the Owczarzy 2008 correction for sodium, magnesium and dNTPs, as Biopython Tm_NN with saltcorr=7) is the one to use for primers; the Wallace rule is a quick estimate for very short oligos.',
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
    ...BUFFER_OPTIONS,
  ],
  maxTextChars: 50 * 1024 * 1024,
  load: () => import('./melting-temp.run'),
};
