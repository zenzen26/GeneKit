import { iterateStream, streamLines } from './lines';

export type Progress = (bytesRead: number, totalBytes: number) => void;

const PROGRESS_INTERVAL_MS = 100;

/** Streams a file as lines, decompressing gzip when the file starts with the gzip signature. */
export async function openLines(file: Blob, onProgress?: Progress) {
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
  if (gzip) bytes = bytes.pipeThrough(new DecompressionStream('gzip') as unknown as TransformStream<Uint8Array, Uint8Array>);
  const text = bytes.pipeThrough(new TextDecoderStream() as unknown as TransformStream<Uint8Array, string>);
  return { gzip, lines: streamLines(iterateStream(text)), finish: () => onProgress?.(file.size, file.size) };
}
