import { reversePalindromes } from '../core/motifs/palindromes';
import { applyToRecords } from './applyToRecords';
import type { ToolRun } from './types';

export const run: ToolRun = (input, options) => {
  const min = Number(options.minLength);
  const max = Number(options.maxLength);
  if (min > max) throw new Error('Minimum Length cannot be larger than Maximum Length.');
  return applyToRecords(
    input,
    (sequence) => {
      const found = reversePalindromes(sequence, min, max);
      if (found.length === 0) return 'No reverse palindromes.';
      return ['Start\tLength\tSequence', ...found.map((p) => `${p.start}\t${p.length}\t${p.sequence}`)].join('\n');
    },
    'report',
  );
};
