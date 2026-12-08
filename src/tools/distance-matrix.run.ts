import { distanceMatrix, type DistanceModel } from '../core/phylo/distance';
import { formatInteger } from '../lib/format';
import { readFastaRecords } from './applyToRecords';
import type { ToolRun } from './types';

const MAX_SEQUENCES = 100;

export const run: ToolRun = (input, options) => {
  const records = readFastaRecords(input, 2);
  if (records.length > MAX_SEQUENCES) throw new Error(`Up to ${MAX_SEQUENCES} sequences are supported here.`);
  const model = options.model === 'jc' ? 'jc' : ('p' as DistanceModel);
  const { names, values } = distanceMatrix(records.map((r) => r.id), records.map((r) => r.sequence), model);

  const title = `${model === 'jc' ? 'Jukes-Cantor distance' : 'p-distance'}, ${formatInteger(names.length)} sequences, ${formatInteger(records[0].sequence.length)} sites`;
  const rows = names.map((name, i) => [name, ...values[i].map((v) => (v === null ? 'NA' : v.toFixed(4)))].join('\t'));
  return [title, '', `\t${names.join('\t')}`, ...rows].join('\n');
};
