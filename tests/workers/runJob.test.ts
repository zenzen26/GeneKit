import { gzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { toResult, PREVIEW_CHARS } from '../../src/lib/toolResult';
import { readPreview } from '../../src/core/parse/preview';
import { readAllText, runJob } from '../../src/workers/runJob';
import { runTool } from '../../src/tools/types';
import { getTool } from '../../src/tools/registry';

const fasta = '>a\nACGTACGT\n>b\nTTTTGGGG\n';
const blobOf = (text: string) => new Blob([text]);
const textOf = (source: string | Blob) => (typeof source === 'string' ? Promise.resolve(source) : source.text());

describe('running a tool on a file in the background', () => {
  it('gives the same output as running it on the text directly', async () => {
    const tool = getTool('reverse-complement')!;
    const outcome = await runJob({ kind: 'tool', toolId: 'reverse-complement', options: {} }, blobOf(fasta));
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    expect(outcome.inputChars).toBe(fasta.length);
    expect(await textOf(outcome.outputs[0].source)).toBe(runTool(tool, fasta, {}));
  });

  it('reads gzip, including several members', async () => {
    const file = new Blob([gzipSync('>a\nACGT'), gzipSync('ACGT\n>b\nTTTT\n')]);
    const outcome = await runJob({ kind: 'tool', toolId: 'sequence-info', options: {} }, file);
    expect(outcome.ok).toBe(true);
    if (outcome.ok) expect(await textOf(outcome.outputs[0].source)).toBe(runTool(getTool('sequence-info')!, '>a\nACGTACGT\n>b\nTTTT\n', {}));
  });

  it('runs a workflow and returns every step', async () => {
    const outcome = await runJob({ kind: 'recipe', steps: [{ toolId: 'reverse-complement' }, { toolId: 'translate' }] }, blobOf('ATGGCCAAATAA'));
    expect(outcome.ok).toBe(true);
    if (outcome.ok) expect(outcome.outputs.map((o) => o.toolId)).toEqual(['reverse-complement', 'translate']);
  });

  it('reports a tool error as a message, not a crash', async () => {
    const outcome = await runJob({ kind: 'tool', toolId: 'find-motif', options: { pattern: '' } }, blobOf(fasta));
    expect(outcome).toMatchObject({ ok: false });
  });

  it('reports a workflow error with its step number', async () => {
    const outcome = await runJob({ kind: 'recipe', steps: [{ toolId: 'pairwise-alignment' }] }, blobOf('ACGT'));
    expect(outcome).toMatchObject({ ok: false, message: expect.stringMatching(/^Step 1: /) });
  });

  it('reports an unknown tool', async () => {
    expect(await runJob({ kind: 'tool', toolId: 'nope', options: {} }, blobOf('ACGT'))).toEqual({ ok: false, message: 'Unknown tool "nope".' });
  });

  it('stops reading once the text passes the limit, naming gzip when that is why', async () => {
    await expect(readAllText(blobOf('A'.repeat(100)), 50)).rejects.toThrow(/more than/);
    await expect(readAllText(new Blob([gzipSync('A'.repeat(100_000))]), 50_000)).rejects.toThrow(/once decompressed/);
  });

  it('streams record-by-record tools through gzip and matches the whole-file output, preview included', async () => {
    const records = Array.from({ length: 3000 }, (_, i) => `>r${i}\n${'ACGTTGCA'.repeat(10 + (i % 17))}\n`).join('');
    const file = new Blob([gzipSync(records.slice(0, 70_000)), gzipSync(records.slice(70_000))]);
    const outcome = await runJob({ kind: 'tool', toolId: 'six-frame', options: {} }, file);
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    const whole = runTool(getTool('six-frame')!, records, {});
    const [output] = outcome.outputs;
    expect(outcome.inputChars).toBe(records.length);
    expect(await textOf(output.source)).toBe(whole);
    expect(output.characters).toBe(whole.length);
    expect(output.truncated).toBe(whole.length > PREVIEW_CHARS);
    expect(output.preview).toBe(whole.slice(0, PREVIEW_CHARS));
  });

  it('keeps the whole output as a file and only a preview as text when it is long', async () => {
    const long = '>x\n' + 'ACGT'.repeat(PREVIEW_CHARS);
    const outcome = await runJob({ kind: 'tool', toolId: 'clean-sequence', options: {} }, blobOf(long));
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    const [output] = outcome.outputs;
    expect(output.truncated).toBe(true);
    expect(output.preview).toHaveLength(PREVIEW_CHARS);
    expect(output.characters).toBe((await textOf(output.source)).length);
  });
});

describe('results and previews', () => {
  it('truncates only past the preview limit', () => {
    expect(toResult('short')).toMatchObject({ preview: 'short', truncated: false, characters: 5 });
    expect(toResult('x'.repeat(PREVIEW_CHARS + 1))).toMatchObject({ truncated: true, characters: PREVIEW_CHARS + 1 });
  });

  it('previews the start of a file, gzipped or not, and says when there is more', async () => {
    const lines = Array.from({ length: 100 }, (_, i) => `line ${i}`).join('\n');
    expect(await readPreview(blobOf(lines), { maxLines: 5 })).toEqual({ text: 'line 0\nline 1\nline 2\nline 3\nline 4', truncated: true });
    expect(await readPreview(new Blob([gzipSync(lines)]), { maxLines: 3 })).toMatchObject({ truncated: true });
    expect(await readPreview(blobOf('a\nb'))).toEqual({ text: 'a\nb', truncated: false });
  });
});

describe('tools with a size limit', () => {
  it('refuses input over the limit with a clear message', () => {
    const tool = getTool('six-frame')!;
    expect(() => runTool(tool, 'A'.repeat(tool.maxTextChars! + 1), {})).toThrow(/Six-Frame Translation takes up to 20 MB/);
  });
});
