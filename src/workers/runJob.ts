import { openText, type Progress } from '../core/parse/openLines';
import { MAX_LARGE_TEXT_CHARS, MAX_WORKFLOW_TEXT_CHARS, formatBytes } from '../lib/limits';
import { PREVIEW_CHARS, type ToolResult } from '../lib/toolResult';
import { getTool } from '../tools/registry';
import { runTool, type Options } from '../tools/types';
import { RecipeError, runRecipe, type Step } from '../workflows/runner';

export type Job = { kind: 'tool'; toolId: string; options: Options } | { kind: 'recipe'; steps: readonly Step[] };

export interface JobOutput extends ToolResult {
  toolId: string;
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

export async function runJob(job: Job, file: Blob, onProgress?: Progress, onRunning?: () => void): Promise<JobOutcome> {
  try {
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
    return { ok: false, message: error instanceof Error ? error.message : String(error) };
  }
}
