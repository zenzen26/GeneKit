import { substitutionCounts } from '../core/stats/compare';
import { formatInteger } from '../lib/format';
import { readFastaRecords } from './applyToRecords';
import type { Tool } from './types';

const ratioFormat = new Intl.NumberFormat('en', { minimumFractionDigits: 2, maximumFractionDigits: 4 });

export const tsTvTool: Tool = {
  id: 'ts-tv',
  name: 'Transitions and Transversions',
  category: 'Alignment',
  description:
    'Counts transitions (A↔G, C↔T) and transversions between two sequences of equal length, and their ratio. Positions with ambiguous bases are skipped. Paste two FASTA records.',
  input: 'any',
  output: 'report',
  run: (input) => {
    const [first, second] = readFastaRecords(input, 2);
    const { transitions, transversions, ratio } = substitutionCounts(first.sequence, second.sequence);
    return [
      `${first.id} and ${second.id}`,
      `Transitions: ${formatInteger(transitions)}`,
      `Transversions: ${formatInteger(transversions)}`,
      `Ts/Tv ratio: ${ratio === null ? 'not defined (no transversions)' : ratioFormat.format(ratio)}`,
    ].join('\n');
  },
};
