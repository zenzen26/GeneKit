import { Gunzip } from 'fflate';
import { iterateStream, streamLines } from './lines';

export type Progress = (bytesRead: number, totalBytes: number) => void;

const PROGRESS_INTERVAL_MS = 100;

/**
 * Decompresses gzip as a stream, including files made of several gzip members, which is what bgzip (BGZF) and
 * `cat a.gz b.gz` produce. The browsers' DecompressionStream rejects those with "Junk found after end of compressed data".
 */
export function gunzipStream(): TransformStream<Uint8Array, Uint8Array> {
  let gunzip: Gunzip;
  return new TransformStream<Uint8Array, Uint8Array>({
    start(controller) {
      gunzip = new Gunzip((chunk) => controller.enqueue(chunk));
    },
    transform(chunk) {
      gunzip.push(chunk);
    },
    flush() {
      gunzip.push(new Uint8Array(0), true);
    },
  });
}

/** Streams a file as text chunks, decompressing gzip when the file starts with the gzip signature. */
export async function openText(file: Blob, onProgress?: Progress) {
  const magic = new Uint8Array(await file.slice(0, 2).arrayBuffer());
  const gzip = magic[0] === 0x1f && magic[1] === 0x8b;

  let bytesRead = 0;
  let lastReport = 0;
  const counter = new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      bytesRead += chunk.byteLength;
      const now = performance.now();
      if (onProgress && now - lastReport >= PROGRESS_INTERVAL_MS) {
        lastReport = now;
        onProgress(bytesRead, file.size);
      }
      controller.enqueue(chunk);
    },
  });

  let bytes: ReadableStream<Uint8Array> = file.stream().pipeThrough(counter);
  if (gzip) bytes = bytes.pipeThrough(gunzipStream());
  const text = bytes.pipeThrough(new TextDecoderStream() as unknown as TransformStream<Uint8Array, string>);
  return { gzip, chunks: iterateStream(text), finish: () => onProgress?.(file.size, file.size) };
}

/** Streams a file as lines, decompressing gzip when the file starts with the gzip signature. */
export async function openLines(file: Blob, onProgress?: Progress) {
  const { gzip, chunks, finish } = await openText(file, onProgress);
  return { gzip, lines: streamLines(chunks), finish };
}
