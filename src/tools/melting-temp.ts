import { tmNearestNeighbor, tmWallace } from '../core/stats/meltingTemp';
import { gcContent } from '../core/sequence/composition';
import { applyToRecords } from './applyToRecords';
import { formatPercent } from '../lib/format';
import type { Tool } from './types';

const tempFormat = new Intl.NumberFormat('en', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export const meltingTempTool: Tool = {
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
  run: (input, options) =>
    applyToRecords(
      input,
      (sequence) => {
        const tm =
          options.method === 'wallace'
            ? tmWallace(sequence)
            : tmNearestNeighbor(sequence, { sodiumMm: Number(options.sodiumMm), oligoNm: Number(options.oligoNm) });
        return [`Tm: ${tempFormat.format(tm)} °C`, `Length: ${sequence.length} bases`, `GC content: ${formatPercent(gcContent(sequence))}`].join('\n');
      },
      'report',
    ),
};
