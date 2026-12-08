import { type GeneticCodeKey } from '../core/tables/codons';
import { translate } from '../core/translate/translate';
import { applyToRecords } from './applyToRecords';
import type { ToolRun } from './types';

export const run: ToolRun = (input, options) =>
  applyToRecords(
    input,
    (sequence) => translate(sequence, { code: options.code as GeneticCodeKey, toStop: options.toStop === true }),
    'fasta',
  );
