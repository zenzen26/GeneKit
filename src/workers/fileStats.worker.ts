import { previewFile, scanStats, type PreviewOutcome, type StatsOutcome } from './scan';
import { errorMessage } from '../lib/errorMessage';

/** The file as a Blob (a loaded file, or one picked from Recent files) and the name to show. */
export type WorkerRequest = { file: Blob; name: string; mode: 'stats' } | { file: Blob; name: string; mode: 'preview'; count: number };

export type WorkerMessage =
  | { type: 'progress'; bytes: number; total: number }
  | { type: 'stats'; outcome: StatsOutcome }
  | { type: 'preview'; outcome: PreviewOutcome }
  | { type: 'error'; message: string };

const scope = self as unknown as {
  onmessage: ((event: MessageEvent<WorkerRequest>) => void) | null;
  postMessage(message: WorkerMessage): void;
};

scope.onmessage = async ({ data }) => {
  try {
    if (data.mode === 'stats') {
      const outcome = await scanStats(data.file, (bytes, total) => scope.postMessage({ type: 'progress', bytes, total }));
      scope.postMessage({ type: 'stats', outcome });
    } else {
      scope.postMessage({ type: 'preview', outcome: await previewFile(data.file, data.count) });
    }
  } catch (error) {
    scope.postMessage({ type: 'error', message: errorMessage(error) });
  }
};
