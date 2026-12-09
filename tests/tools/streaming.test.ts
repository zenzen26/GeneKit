import { describe, expect, it } from 'vitest';
import { TOOLS, getTool } from '../../src/tools/registry';
import { runTool, type Options, type Tool } from '../../src/tools/types';
import { streamTool } from '../../src/workers/streamTool';

let seed = 20261209;
const random = () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 2 ** 32;
};
const letters = (alphabet: string, n: number) => Array.from({ length: n }, () => alphabet[Math.floor(random() * alphabet.length)]).join('');

/** FASTA with records of varied length, wrapped lines, some lowercase, optional CRLF and a leading blank line. */
function fasta(alphabet: string, records: number, crlf = false): string {
  const text = Array.from({ length: records }, (_, i) => {
    const sequence = letters(alphabet, 1 + Math.floor(random() * 400));
    const wrapped = sequence.match(/.{1,60}/g)!.map((line, j) => (j % 3 === 1 ? line.toLowerCase() : line)).join('\n');
    return `>seq${i} sample ${i}\n${wrapped}\n`;
  }).join('');
  const withBlank = `\n${text}`;
  return crlf ? withBlank.replace(/\n/g, '\r\n') : withBlank;
}

async function* chunked(text: string) {
  let at = 0;
  while (at < text.length) {
    const size = 1 + Math.floor(random() * 700);
    yield text.slice(at, at + size);
    at += size;
  }
}

async function streamed(tool: Tool, text: string, options: Options, batchChars: number) {
  let output = '';
  await streamTool(tool, chunked(text), options, (part) => (output += part), { batchChars, maxRecordChars: 1_000_000 });
  return output;
}

const OPTIONS: Record<string, Options> = {
  'find-motif': { pattern: 'ATG', mismatches: 1, bothStrands: true },
  'orf-finder': { minLength: 5 },
  'gc-window': { window: 20, step: 7 },
  // Every step that depends on earlier records (duplicates, sampling, first N) is on; tests/tools/filterRecords.test.ts covers more.
  'filter-records': { minLength: 20, pattern: 'sample', unique: true, fraction: 0.7, seed: 5, first: 25 },
};
const streaming = TOOLS.filter((tool) => tool.stream);

describe('tools that run record by record', () => {
  it('include the per-sequence tools', () => {
    expect(streaming.map((tool) => tool.id).sort()).toEqual([
      'clean-sequence', 'codon-usage', 'filter-records', 'find-motif', 'gc-window', 'kmer-counts', 'orf-finder', 'protein-mass', 'protein-params', 'restriction-sites',
      'reverse-complement', 'reverse-palindromes', 'reverse-translate', 'sequence-info', 'six-frame', 'transcribe', 'translate', 'virtual-digest',
    ]);
  });

  for (const tool of streaming) {
    it(`${tool.name}: batches give exactly the whole-file output`, async () => {
      const alphabet = tool.input === 'protein' ? 'ACDEFGHIKLMNPQRSTVWY' : 'ACGT';
      for (const crlf of [false, true]) {
        const text = fasta(alphabet, 40, crlf);
        const whole = runTool(tool, text, OPTIONS[tool.id]);
        for (const batchChars of [1, 300, 2_000, 1_000_000]) {
          expect(await streamed(tool, text, OPTIONS[tool.id] ?? {}, batchChars), `batch ${batchChars}, crlf ${crlf}`).toBe(whole);
        }
      }
    });
  }
});

describe('memory limits', () => {
  // Measured 2026-12-09 in Node with a 4 GB heap: on one 100 MB sequence these peaked at 2.5–3.9 GB. At these limits
  // every tool peaks at 1.6 GB or less. Streaming tools apply the limit per sequence, the others to the whole text.
  it('caps the tools that need the most memory for their input', () => {
    const limits = Object.fromEntries(TOOLS.filter((tool) => tool.maxTextChars).map((tool) => [tool.id, tool.maxTextChars! / 1024 / 1024]));
    expect(limits).toEqual({ 'six-frame': 20, 'reverse-palindromes': 25, transcribe: 50, 'orf-finder': 50, 'melting-temp': 50, 'primer-check': 50 });
  });
});

describe('streaming edge cases', () => {
  const translate = getTool('translate')!;

  it('runs header-less text as one sequence', async () => {
    const text = letters('ACGT', 5000);
    expect(await streamed(translate, text, {}, 100)).toBe(runTool(translate, text));
  });

  it('refuses a single record longer than the limit, naming the tool', async () => {
    const text = `>big\n${letters('ACGT', 5000)}\n>small\nACGT\n`;
    await expect(streamTool(translate, chunked(text), {}, () => {}, { batchChars: 100, maxRecordChars: 1000 })).rejects.toThrow(/One sequence in this file is longer than .* Translate/);
    await expect(streamTool(translate, chunked(letters('ACGT', 5000)), {}, () => {}, { maxRecordChars: 1000 })).rejects.toThrow(/One sequence/);
  });

  it('skips batches with no ORFs, and fails only when the whole file has none', async () => {
    const orfs = getTool('orf-finder')!;
    const none = '>a\nCCCCCCCCCCCCCCCCCCCCCCCC\n';
    const some = '>b\nATGAAACCCGGGTTTAAACCCGGGTAA\n';
    const text = none.repeat(20) + some + none.repeat(20);
    expect(await streamed(orfs, text, { minLength: 5 }, 50)).toBe(runTool(orfs, text, { minLength: 5 }));
    await expect(streamTool(orfs, chunked(none.repeat(5)), { minLength: 5 }, () => {}, { batchChars: 50, maxRecordChars: 1000 })).rejects.toThrow(/No ORFs found/);
  });

  it('keeps a tool limit per batch, so six-frame never sees more than its maximum at once', async () => {
    const sixFrame = getTool('six-frame')!;
    const text = fasta('ACGT', 30);
    expect(await streamed({ ...sixFrame, maxTextChars: 500 }, text, {}, 1_000_000)).toBe(runTool(sixFrame, text));
  });
});
