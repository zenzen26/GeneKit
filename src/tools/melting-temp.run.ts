import { tmNearestNeighbor, tmWallace } from '../core/stats/meltingTemp';
import { gcContent } from '../core/sequence/composition';
import { applyToRecords } from './applyToRecords';
import { formatPercent } from '../lib/format';
import { bufferFrom } from './bufferOptions';
import type { ToolRun } from './types';

const tempFormat = new Intl.NumberFormat('en', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export const run: ToolRun = (input, options) =>
  applyToRecords(
    input,
    (sequence) => {
      const tm =
        options.method === 'wallace'
          ? tmWallace(sequence)
          : tmNearestNeighbor(sequence, bufferFrom(options));
      return [`Tm: ${tempFormat.format(tm)} °C`, `Length: ${sequence.length} bases`, `GC content: ${formatPercent(gcContent(sequence))}`].join('\n');
    },
    'report',
  );
