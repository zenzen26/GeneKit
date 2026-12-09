import type { GeneticCodeKey } from '../core/tables/codons';
import { reverseTranslate } from '../core/translate/reverseTranslate';
import { flatMapRecords } from './applyToRecords';
import type { ToolRun } from './types';

const MAX_LISTED = 10;

export const run: ToolRun = (input, options) =>
  flatMapRecords(input, ({ id, sequence }) => {
    const { sequence: dna, inexact } = reverseTranslate(sequence, options.code as GeneticCodeKey);
    const listed = inexact.slice(0, MAX_LISTED).map((entry) => `${entry.aminoAcid}${entry.position}`);
    const more = inexact.length > MAX_LISTED ? ` and ${inexact.length - MAX_LISTED} more` : '';
    const note = inexact.length > 0 ? ` back-translated; inexact at ${listed.join(', ')}${more}` : ' back-translated';
    return [{ id, description: `${id}${note}`, sequence: dna }];
  });
