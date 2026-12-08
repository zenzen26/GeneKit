import { type GeneticCodeKey } from '../core/tables/codons';
import { findOrfs } from '../core/translate/orfs';
import { flatMapRecords } from './applyToRecords';
import { orfFinderTool } from './orf-finder';
import type { ToolRun } from './types';

/** Every ORF as FASTA, or '' when there are none (a batch of a large file may have none). */
export const runBatch: ToolRun = (input, options) =>
  flatMapRecords(input, ({ id, sequence }) =>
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

export const run: ToolRun = (input, options) => {
  const output = runBatch(input, options);
  if (!output) throw new Error(orfFinderTool.stream!.emptyMessage);
  return output;
};
