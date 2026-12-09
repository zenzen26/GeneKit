import type { MtCallSet } from '../core/mtdna/calls';
import type { MtCallsReply } from '../workers/mtCalls.worker';

/** Reads mitochondrial calls from a file in a background worker, then stops the worker. */
export function readMtCallsInWorker(file: Blob): Promise<MtCallSet> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('../workers/mtCalls.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }: MessageEvent<MtCallsReply>) => {
      worker.terminate();
      if (data.ok) resolve(data.set);
      else reject(new Error(data.message));
    };
    worker.onerror = () => {
      worker.terminate();
      reject(new Error('The background worker stopped unexpectedly. The file may be too large for this browser tab.'));
    };
    worker.postMessage(file);
  });
}
