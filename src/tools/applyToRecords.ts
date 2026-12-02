import { cleanSequence } from '../core/sequence/clean';
import { formatFasta, parseFasta, type FastaRecord } from '../core/parse/fasta';

type Mode = 'fasta' | 'report';

export interface SequenceRecord {
  id: string;
  sequence: string;
}

const isFasta = (input: string) => input.trimStart().startsWith('>');

export function readRecords(input: string): SequenceRecord[] {
  if (!isFasta(input)) return [{ id: 'sequence', sequence: cleanSequence(input) }];
  return parseFasta(input).map((r) => ({ id: r.id, sequence: cleanSequence(r.sequence) }));
}

export function applyToRecords(input: string, fn: (sequence: string) => string, mode: Mode): string {
  if (!isFasta(input)) return fn(cleanSequence(input));

  const records = parseFasta(input);
  if (mode === 'fasta') {
    return formatFasta(records.map((r) => ({ ...r, sequence: fn(cleanSequence(r.sequence)) })));
  }
  return records.map((r) => `# ${r.id}\n${fn(cleanSequence(r.sequence))}`).join('\n\n');
}

export function flatMapRecords(input: string, fn: (record: SequenceRecord) => FastaRecord[]): string {
  return formatFasta(readRecords(input).flatMap(fn));
}

export function readFastaRecords(input: string, minimum: number): SequenceRecord[] {
  const records = isFasta(input) ? readRecords(input) : [];
  if (records.length < minimum) {
    const count = minimum === 2 ? 'two sequences' : `at least ${minimum} sequences`;
    throw new Error(`Paste ${count} as FASTA, each starting with a ">" header line.`);
  }
  return records;
}
