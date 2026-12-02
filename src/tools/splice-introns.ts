import { formatFasta } from '../core/parse/fasta';
import { parseRanges, removeIntrons, removeRanges } from '../core/translate/splice';
import { readRecords } from './applyToRecords';
import type { Tool } from './types';

export const spliceIntronsTool: Tool = {
  id: 'splice-introns',
  name: 'Splice Introns',
  category: 'Central Dogma',
  description:
    'Removes introns to leave the exons. Either paste the gene as the first FASTA record and the introns as the records after it, or paste one sequence and enter the position ranges to remove (1-based, such as 10-25, 40-60).',
  input: 'any',
  output: 'nucleotide',
  options: [{ id: 'ranges', label: 'Ranges to remove', type: 'text', default: '', placeholder: '10-25, 40-60' }],
  run: (input, options) => {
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
  },
};
