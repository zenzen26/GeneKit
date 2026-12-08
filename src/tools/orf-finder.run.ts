import { type GeneticCodeKey } from '../core/tables/codons';
import { findOrfs } from '../core/translate/orfs';
import { flatMapRecords } from './applyToRecords';
import type { ToolRun } from './types';

export const run: ToolRun = (input, options) => {
  const output = flatMapRecords(input, ({ id, sequence }) =>
    findOrfs(sequence, {
      code: options.code as GeneticCodeKey,
      minLength: Number(options.minLength),
      alternativeStarts: options.alternativeStarts === true,
    }).map((orf, i) => {
      const name = `${id}_orf${i + 1}`;
      const signedFrame = `${orf.strand}${orf.frame}`;
      const note = orf.hasStop ? '' : ' no stop';
      return {
        id: name,
        description: `${name} ${signedFrame} ${orf.start}-${orf.end} ${orf.protein.length}aa${note}`,
        sequence: orf.protein,
      };
    }),
  );
  if (!output) throw new Error('No ORFs found. Try a lower minimum length.');
  return output;
};
