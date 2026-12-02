import { hammingDistance } from '../core/stats/compare';
import { formatInteger, formatPercent } from '../lib/format';
import { readFastaRecords } from './applyToRecords';
import type { Tool } from './types';

const SHOWN_POSITIONS = 50;

export const hammingDistanceTool: Tool = {
  id: 'hamming-distance',
  name: 'Hamming Distance',
  category: 'Alignment',
  description: 'Counts the positions where two sequences of equal length differ. Paste two FASTA records.',
  input: 'any',
  output: 'report',
  run: (input) => {
    const [first, second] = readFastaRecords(input, 2);
    const { distance, positions } = hammingDistance(first.sequence, second.sequence);
    const length = first.sequence.length;
    const lines = [
      `${first.id} and ${second.id}`,
      `Hamming distance: ${formatInteger(distance)} of ${formatInteger(length)} positions (${formatPercent(length ? distance / length : 0)})`,
    ];
    if (positions.length) {
      const shown = positions.slice(0, SHOWN_POSITIONS).join(', ');
      const more = positions.length > SHOWN_POSITIONS ? ` and ${formatInteger(positions.length - SHOWN_POSITIONS)} more` : '';
      lines.push(`Differing positions: ${shown}${more}`);
    }
    return lines.join('\n');
  },
};
