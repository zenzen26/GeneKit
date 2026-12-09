import { openText, type Progress } from '../core/parse/openLines';
import { MAX_LARGE_TEXT_CHARS, MAX_WORKFLOW_TEXT_CHARS, formatBytes } from '../lib/limits';
import { PREVIEW_CHARS, type ToolResult } from '../lib/toolResult';
import { getTool } from '../tools/registry';
import { runTool, type Options } from '../tools/types';
import { RecipeError, runRecipe, type Step } from '../workflows/runner';
import { streamTool } from './streamTool';
import { errorMessage } from '../lib/errorMessage';

export type Job = { kind: 'tool'; toolId: string; options: Options } | { kind: 'recipe'; steps: readonly Step[] };

export interface JobOutput extends ToolResult {
  toolId: string;
  /** A line about the run from the tool, such as how many records Filter Sequences kept. */
  note?: string;
}

export type JobOutcome =
  | { ok: true; inputChars: number; outputs: JobOutput[] }
  | { ok: false; message: string };

/** Reads the whole text of a (possibly gzipped) file, refusing once it grows past the limit. */
export async function readAllText(file: Blob, maxChars: number, onProgress?: Progress): Promise<string> {
  const { chunks, finish } = await openText(file, onProgress);
  const parts: string[] = [];
  let total = 0;
  for await (const chunk of chunks) {
    total += chunk.length;
    if (total > maxChars) {
      throw new Error(`This file has more than ${formatBytes(maxChars)} of text${file.size < maxChars ? ' once decompressed' : ''}. Split it first, or use SeqKit or Biopython.`);
    }
    parts.push(chunk);
  }
  finish();
  return parts.join('');
}

const asOutput = (toolId: string, output: string): JobOutput => {
  const truncated = output.length > PREVIEW_CHARS;
  return { toolId, preview: truncated ? output.slice(0, PREVIEW_CHARS) : output, characters: output.length, truncated, source: new Blob([output]) };
};

/** Collects streamed output as Blob pieces (so it never forms one huge string), keeping the start as a preview. */
function outputCollector(toolId: string) {
  const pieces: Blob[] = [];
  let pending: string[] = [];
  let pendingChars = 0;
  let preview = '';
  let characters = 0;
  const flush = () => {
    if (pending.length > 0) pieces.push(new Blob(pending));
    pending = [];
    pendingChars = 0;
  };
  return {
    add(text: string) {
      if (preview.length < PREVIEW_CHARS) preview += text.slice(0, PREVIEW_CHARS - preview.length);
      characters += text.length;
      pending.push(text);
      pendingChars += text.length;
      if (pendingChars >= 16 * 1024 * 1024) flush();
    },
    finish(): JobOutput {
      flush();
      return { toolId, preview, characters, truncated: characters > PREVIEW_CHARS, source: new Blob(pieces) };
    },
  };
}

export async function runJob(job: Job, file: Blob, onProgress?: Progress, onRunning?: () => void): Promise<JobOutcome> {
  try {
    const streaming = job.kind === 'tool' ? getTool(job.toolId) : undefined;
    if (streaming?.stream) {
      const { chunks, finish } = await openText(file, onProgress);
      onRunning?.();
      const output = outputCollector(streaming.id);
      const { inputChars, note } = await streamTool(streaming, chunks, job.kind === 'tool' ? job.options : {}, (text) => output.add(text), {
        maxRecordChars: Math.min(MAX_LARGE_TEXT_CHARS, streaming.maxTextChars ?? MAX_LARGE_TEXT_CHARS),
      });
      finish();
      return { ok: true, inputChars, outputs: [{ ...output.finish(), note }] };
    }
    const toolLimit = job.kind === 'tool' ? getTool(job.toolId)?.maxTextChars : undefined;
    const maxChars = job.kind === 'recipe' ? MAX_WORKFLOW_TEXT_CHARS : Math.min(MAX_LARGE_TEXT_CHARS, toolLimit ?? MAX_LARGE_TEXT_CHARS);
    const text = await readAllText(file, maxChars, onProgress);
    onRunning?.();
    if (job.kind === 'tool') {
      const tool = getTool(job.toolId);
      if (!tool) return { ok: false, message: `Unknown tool "${job.toolId}".` };
      return { ok: true, inputChars: text.length, outputs: [asOutput(job.toolId, runTool(tool, text, job.options))] };
    }
    const results = runRecipe(job.steps, text, getTool);
    return { ok: true, inputChars: text.length, outputs: results.map((result) => asOutput(result.toolId, result.output)) };
  } catch (error) {
    if (error instanceof RecipeError) return { ok: false, message: `Step ${error.stepIndex + 1}: ${error.message}` };
    return { ok: false, message: errorMessage(error) };
  }
}
