import { backTranscribe, transcribe } from '../core/sequence/strand';
import { applyToRecords } from './applyToRecords';
import type { ToolRun } from './types';

export const run: ToolRun = (input, options) =>
  applyToRecords(input, options.direction === 'rna-to-dna' ? backTranscribe : transcribe, 'fasta');
