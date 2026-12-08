import { formatFasta } from '../core/parse/fasta';
import { parseRanges, removeIntrons, removeRanges } from '../core/translate/splice';
import { readRecords } from './applyToRecords';
import type { ToolRun } from './types';

export const run: ToolRun = (input, options) => {
  const [gene, ...rest] = readRecords(input);
  if (!gene?.sequence) throw new Error('Paste a sequence to splice.');
  const ranges = String(options.ranges).trim();

  let spliced: string;
  if (ranges) {
    spliced = removeRanges(gene.sequence, parseRanges(ranges));
  } else {
    if (rest.length === 0) {
      throw new Error('Paste the introns as FASTA records after the gene, or enter the ranges to remove.');
    }
    spliced = removeIntrons(gene.sequence, rest.map((record) => record.sequence));
  }
  return formatFasta([{ id: gene.id, description: `${gene.id} spliced`, sequence: spliced }]);
};
