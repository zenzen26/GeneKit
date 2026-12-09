import { describe, expect, it } from 'vitest';
import fixture from '../fixtures/filter_records.json';
import { mulberry32 } from '../../src/core/sequence/filterRecords';
import { getTool } from '../../src/tools/registry';
import { runTool, type Options } from '../../src/tools/types';
import { streamTool } from '../../src/workers/streamTool';

const tool = getTool('filter-records')!;
const run = (input: string, options: Options = {}) => runTool(tool, input, options);

async function* pieces(text: string, size: number) {
  for (let at = 0; at < text.length; at += size) yield text.slice(at, at + size);
}

async function streamed(text: string, options: Options, batchChars: number) {
  let output = '';
  const { note } = await streamTool(tool, pieces(text, 97), options, (part) => (output += part), { batchChars, maxRecordChars: 1_000_000 });
  return { output, note };
}

const cases = fixture.cases.map((c, i) => [`${i}: file ${c.file} ${JSON.stringify(c.options)}`, { ...c, options: c.options as Options }] as const);

describe('Filter Sequences, as Biopython SeqIO with the same rules in Python', () => {
  it('draws the same mulberry32 numbers as the Python copy', () => {
    for (const [seed, draws] of Object.entries(fixture.mulberry32)) {
      const draw = mulberry32(Number(seed));
      expect(draws.map(() => draw())).toEqual(draws);
    }
  });

  it.each(cases)('%s', (_name, c) => {
    const input = fixture.files[c.file];
    if (c.kept === 0) {
      expect(() => run(input, c.options)).toThrow('No records passed the filters.');
      return;
    }
    expect(`${run(input, c.options)}\n`).toBe(c.output);
  });

  it.each(cases)('%s: batches give the whole-file output and counts', async (_name, c) => {
    const input = fixture.files[c.file];
    for (const batchChars of [1, 500, 5_000, 1_000_000]) {
      if (c.kept === 0) {
        await expect(streamed(input, c.options, batchChars)).rejects.toThrow('No records passed the filters.');
        continue;
      }
      const { output, note } = await streamed(input, c.options, batchChars);
      expect(`${output}\n`, `batch ${batchChars}`).toBe(c.output);
      expect(note).toBe(`Kept ${c.kept} of ${c.seen} records (${c.seen - c.kept} removed).`);
    }
  });
});

describe('Filter Sequences options', () => {
  const fasta = '>a one\nACGT\n>b two\nACGTACGT\n>c three\nACGT\n';

  it('keeps headers and reads CRLF and wrapped lines', () => {
    expect(run('>x desc here\r\nAC\r\nGT\r\n', { minLength: 4 })).toBe('>x desc here\nACGT');
  });

  it('matches text literally unless asked for a regular expression', () => {
    const dotted = '>a x.y\nAC\n>b xzy\nGT\n';
    expect(run(dotted, { pattern: 'x.y' })).toBe('>a x.y\nAC');
    expect(run(dotted, { pattern: 'x.y', regex: true })).toBe('>a x.y\nAC\n>b xzy\nGT');
    expect(run(fasta, { pattern: 'o$', regex: true })).toBe('>b two\nACGTACGT');
    expect(() => run(fasta, { pattern: '(unclosed', regex: true })).toThrow(/is not a valid regular expression/);
  });

  it('refuses settings that make no sense', () => {
    expect(() => run(fasta, { minLength: 10, maxLength: 5 })).toThrow(/maximum length is below the minimum/);
    expect(() => run(fasta, { fraction: 0 })).toThrow(/fraction to keep must be above 0/);
    expect(() => run(fasta, { seed: 1.5 })).toThrow(/random seed must be a whole number/);
    expect(() => run('ACGT')).toThrow(/Paste FASTA records/);
  });

  it('gives the same sample for the same seed', () => {
    const many = Array.from({ length: 50 }, (_, i) => `>r${i}\nACGT`).join('\n');
    expect(run(many, { fraction: 0.5, seed: 1 })).toBe(run(many, { fraction: 0.5, seed: 1 }));
    expect(run(many, { fraction: 0.5, seed: 1 })).not.toBe(run(many, { fraction: 0.5, seed: 2 }));
  });
});
