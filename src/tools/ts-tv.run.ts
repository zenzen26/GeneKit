import { substitutionCounts } from '../core/stats/compare';
import { formatInteger } from '../lib/format';
import { readFastaRecords } from './applyToRecords';
import type { ToolRun } from './types';

const ratioFormat = new Intl.NumberFormat('en', { minimumFractionDigits: 2, maximumFractionDigits: 4 });

export const run: ToolRun = (input) => {
  const [first, second] = readFastaRecords(input, 2);
  const { transitions, transversions, ratio } = substitutionCounts(first.sequence, second.sequence);
  return [
    `${first.id} and ${second.id}`,
    `Transitions: ${formatInteger(transitions)}`,
    `Transversions: ${formatInteger(transversions)}`,
    `Ts/Tv ratio: ${ratio === null ? 'not defined (no transversions)' : ratioFormat.format(ratio)}`,
  ].join('\n');
};
