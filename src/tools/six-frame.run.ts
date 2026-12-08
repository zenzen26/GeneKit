import { type GeneticCodeKey } from '../core/tables/codons';
import { sixFrame } from '../core/translate/sixFrame';
import { applyToRecords } from './applyToRecords';
import type { ToolRun } from './types';

export const run: ToolRun = (input, options) =>
  applyToRecords(
    input,
    (sequence) =>
      sixFrame(sequence, options.code as GeneticCodeKey)
        .map(({ frame, protein }) => `Frame ${frame > 0 ? '+' : ''}${frame}: ${protein || '(too short)'}`)
        .join('\n'),
    'report',
  );
