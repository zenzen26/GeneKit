import { applyToRecords } from './applyToRecords';
import type { ToolRun } from './types';

export const run: ToolRun = (input) => applyToRecords(input, (sequence) => sequence, 'fasta');
