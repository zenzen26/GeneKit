import { formatFasta, parseFasta } from '../core/parse/fasta';
import { formatFastq, parseFastq } from '../core/parse/fastq';
import { createRecordFilter } from '../core/sequence/filterRecords';
import { formatInteger } from '../lib/format';
import { filterRecordsTool } from './filter-records';
import type { StartStream, ToolRun } from './types';

function formatOf(text: string): 'fasta' | 'fastq' {
  const first = text.trimStart()[0];
  if (first === '>') return 'fasta';
  if (first === '@') return 'fastq';
  throw new Error('Paste FASTA records (each starting with a ">" header line) or FASTQ records (starting with "@").');
}

/** The kept records of each batch, in the input format (or FASTA); '' for a batch where none were kept. */
export const startStream: StartStream = (options) => {
  const filter = createRecordFilter({
    minLength: Number(options.minLength),
    maxLength: Number(options.maxLength),
    pattern: String(options.pattern),
    regex: options.regex === true,
    unique: options.unique === true,
    fraction: Number(options.fraction),
    seed: Number(options.seed),
    first: Number(options.first),
  });
  return {
    run(batch) {
      if (formatOf(batch) === 'fasta') return formatFasta(parseFasta(batch).filter((r) => filter.keep(r.description, r.sequence)));
      const kept = parseFastq(batch).filter((r) => filter.keep(r.description, r.sequence));
      return options.toFasta === true ? formatFasta(kept) : formatFastq(kept);
    },
    note: () => `Kept ${formatInteger(filter.kept)} of ${formatInteger(filter.seen)} records (${formatInteger(filter.seen - filter.kept)} removed).`,
  };
};

export const run: ToolRun = (input, options) => {
  const output = startStream(options).run(input);
  if (!output) throw new Error(filterRecordsTool.stream!.emptyMessage);
  return output;
};
