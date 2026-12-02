import { distanceMatrix, type DistanceModel } from '../core/phylo/distance';
import { formatInteger } from '../lib/format';
import { readFastaRecords } from './applyToRecords';
import type { Tool } from './types';

const MAX_SEQUENCES = 100;

export const distanceMatrixTool: Tool = {
  id: 'distance-matrix',
  name: 'Distance Matrix',
  category: 'Phylogeny',
  description:
    'Pairwise distances between aligned sequences of equal length. p-distance is the share of differing sites; Jukes-Cantor corrects it for repeated changes at the same site. Gaps and ambiguous bases are skipped. The result is tab-separated, so it pastes into a spreadsheet.',
  input: 'any',
  output: 'report',
  fixedWidth: true,
  options: [
    {
      id: 'model',
      label: 'Distance',
      type: 'select',
      choices: [
        { value: 'p', label: 'p-distance' },
        { value: 'jc', label: 'Jukes-Cantor' },
      ],
      default: 'p',
    },
  ],
  run: (input, options) => {
    const records = readFastaRecords(input, 2);
    if (records.length > MAX_SEQUENCES) throw new Error(`Up to ${MAX_SEQUENCES} sequences are supported here.`);
    const model = options.model === 'jc' ? 'jc' : ('p' as DistanceModel);
    const { names, values } = distanceMatrix(records.map((r) => r.id), records.map((r) => r.sequence), model);

    const title = `${model === 'jc' ? 'Jukes-Cantor distance' : 'p-distance'}, ${formatInteger(names.length)} sequences, ${formatInteger(records[0].sequence.length)} sites`;
    const rows = names.map((name, i) => [name, ...values[i].map((v) => (v === null ? 'NA' : v.toFixed(4)))].join('\t'));
    return [title, '', `\t${names.join('\t')}`, ...rows].join('\n');
  },
};
