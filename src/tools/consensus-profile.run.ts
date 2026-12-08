import { profileMatrix } from '../core/stats/profile';
import { readFastaRecords } from './applyToRecords';
import type { ToolRun } from './types';

export const run: ToolRun = (input) => {
  const { counts, consensus } = profileMatrix(readFastaRecords(input, 2).map((record) => record.sequence));
  const rows = (['A', 'C', 'G', 'T'] as const).map((base) => `${base}: ${counts[base].join(' ')}`);
  return [`Consensus: ${consensus}`, ...rows].join('\n');
};
