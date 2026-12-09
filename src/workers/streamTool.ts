import { defaultOptions, runTool, type Options, type Tool } from '../tools/types';

/** Text handed to a tool at a time. Small enough to keep memory flat, large enough that per-call overhead is negligible. */
export const BATCH_CHARS = 8 * 1024 * 1024;

export interface StreamLimits {
  /** Largest batch. A single record longer than this still runs on its own, up to `maxRecordChars`. */
  batchChars?: number;
  /** Longest single record (or plain, header-less text) allowed. */
  maxRecordChars: number;
}

/**
 * Runs a tool that declares `stream` over FASTA text arriving in chunks, a batch of whole records at a time, and
 * hands each batch's output to `emit` (separators included). The whole input and output are never held at once.
 * Plain text without ">" headers is one sequence, so it is read in full (up to `maxRecordChars`) and run once.
 */
export async function streamTool(
  tool: Tool,
  chunks: AsyncIterable<string>,
  options: Options,
  emit: (text: string) => void,
  limits: StreamLimits,
): Promise<{ inputChars: number; note?: string }> {
  const stream = tool.stream;
  if (!stream) throw new Error(`${tool.name} cannot run record by record.`);
  const runner = tool.startStream?.({ ...defaultOptions(tool), ...options });
  const batchTool: Tool = runner ? { ...tool, runBatch: (batch) => runner.run(batch) } : tool;
  const batchChars = Math.min(limits.batchChars ?? BATCH_CHARS, tool.maxTextChars ?? Infinity);
  const tooLong = () =>
    new Error(`One sequence in this file is longer than ${Math.round(limits.maxRecordChars / 1024 / 1024)} MB, which ${tool.name} cannot hold at once. Split it first.`);

  let buffer = '';
  let inputChars = 0;
  let fasta: boolean | undefined;
  let emitted = false;
  let scannedTo = 0;

  const process = (batch: string) => {
    if (!batch.trim()) return;
    const output = runTool(batchTool, batch, options, true);
    if (!output) return;
    emit(emitted ? stream.separator + output : output);
    emitted = true;
  };

  for await (const chunk of chunks) {
    inputChars += chunk.length;
    buffer += chunk;
    if (fasta === undefined) {
      const start = buffer.trimStart();
      if (start) fasta = start.startsWith('>');
    }
    if (fasta === false) {
      if (buffer.length > limits.maxRecordChars) throw tooLong();
      continue;
    }
    while (buffer.length >= batchChars) {
      // Cut just before the last header line that keeps the batch within batchChars.
      let cut = buffer.lastIndexOf('\n>', batchChars - 1);
      if (cut <= 0) {
        // The first record alone is longer than a batch: run it on its own once its end has arrived. Searching from
        // where the last search stopped keeps a very long record from being rescanned with every chunk.
        cut = buffer.indexOf('\n>', Math.max(1, scannedTo - 1));
        scannedTo = buffer.length;
      }
      if (cut <= 0) {
        if (buffer.length > limits.maxRecordChars) throw tooLong();
        break;
      }
      process(buffer.slice(0, cut + 1));
      buffer = buffer.slice(cut + 1);
      scannedTo = 0;
    }
  }
  process(buffer);
  if (!emitted && stream.emptyMessage) throw new Error(stream.emptyMessage);
  return { inputChars, note: runner?.note() };
}
