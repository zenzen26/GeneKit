import { complement, reverse, type Alphabet } from '../core/sequence/strand';
import { applyToRecords } from './applyToRecords';
import type { ToolRun } from './types';

export const run: ToolRun = (input, options) =>
  applyToRecords(
    input,
    (sequence) => {
      const result = options.complement ? complement(sequence, options.alphabet as Alphabet) : sequence;
      return options.reverse ? reverse(result) : result;
    },
    'fasta',
  );
