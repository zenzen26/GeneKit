import { describe, expect, it } from 'vitest';
import fasta from '../fixtures/fasta.json';
import fastq from '../fixtures/fastq.json';
import { formatFasta, parseFasta, streamFasta } from '../../src/core/parse/fasta';
import { parseFastq, streamFastq } from '../../src/core/parse/fastq';
import { streamLines } from '../../src/core/parse/lines';

async function* chunked(text: string, size: number): AsyncGenerator<string> {
  for (let i = 0; i < text.length; i += size) yield text.slice(i, i + size);
}

async function collect<T>(iterable: AsyncIterable<T>): Promise<T[]> {
  const out: T[] = [];
  for await (const item of iterable) out.push(item);
  return out;
}

const fastaExpected = fasta.records.map((r) => ({ id: r.id, description: r.description, sequence: r.seq }));
const fastqExpected = fastq.records.map((r) => ({ id: r.id, description: r.description, sequence: r.seq, quality: r.qual }));

describe('FASTA parser matches Biopython SeqIO', () => {
  it('parses text', () => {
    expect(parseFasta(fasta.text)).toEqual(fastaExpected);
  });

  it('handles CRLF line endings', () => {
    expect(parseFasta(fasta.text.replaceAll('\n', '\r\n'))).toEqual(fastaExpected);
  });

  it.each([1, 7, 64, 1000])('streams the same records from %i-character chunks', async (size) => {
    const records = await collect(streamFasta(streamLines(chunked(fasta.text, size))));
    expect(records).toEqual(fastaExpected);
  });

  it('handles a file without a trailing newline', () => {
    expect(parseFasta('>a\nAC\nGT')).toEqual([{ id: 'a', description: 'a', sequence: 'ACGT' }]);
  });

  it('ignores text before the first header and blank lines', () => {
    expect(parseFasta('junk\n\n>a\n\nAC\n\n')).toEqual([{ id: 'a', description: 'a', sequence: 'AC' }]);
  });

  it('round-trips through formatFasta', () => {
    expect(parseFasta(formatFasta(parseFasta(fasta.text)))).toEqual(fastaExpected);
  });

  it('wraps sequence lines at 60 characters', () => {
    const lines = formatFasta([{ id: 'x', description: 'x', sequence: 'A'.repeat(130) }]).split('\n');
    expect(lines.map((l) => l.length)).toEqual([2, 60, 60, 10]);
  });
});

describe('FASTQ parser matches Biopython SeqIO', () => {
  it('parses text', () => {
    expect(parseFastq(fastq.text)).toEqual(fastqExpected);
  });

  it.each([1, 9, 100])('streams the same records from %i-character chunks', async (size) => {
    const records = await collect(streamFastq(streamLines(chunked(fastq.text, size))));
    expect(records).toEqual(fastqExpected);
  });

  it('rejects mismatched sequence and quality lengths', () => {
    expect(() => parseFastq('@r\nACGT\n+\nIII\n')).toThrow(/different sequence and quality lengths/);
  });

  it('rejects a truncated record', () => {
    expect(() => parseFastq('@r\nACGT\n+\n')).toThrow(/middle of a record/);
  });

  it('rejects a record without "@"', () => {
    expect(() => parseFastq('r\nACGT\n+\nIIII\n')).toThrow(/must start with "@"/);
  });
});
