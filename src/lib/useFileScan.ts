import { useCallback, useEffect, useRef, useState } from 'react';
import type { PreviewOutcome, StatsOutcome } from '../workers/scan';
import type { WorkerMessage, WorkerRequest } from '../workers/fileStats.worker';

export type ScanState =
  | { status: 'idle' }
  | { status: 'running'; task: 'stats' | 'preview'; fileName: string; bytes: number; total: number }
  | { status: 'stats'; fileName: string; outcome: StatsOutcome }
  | { status: 'preview'; fileName: string; outcome: PreviewOutcome }
  | { status: 'failed'; message: string }
  | { status: 'cancelled' };

export function useFileScan() {
  const [state, setState] = useState<ScanState>({ status: 'idle' });
  const worker = useRef<Worker | null>(null);

  const stop = useCallback(() => {
    worker.current?.terminate();
    worker.current = null;
  }, []);

  useEffect(() => stop, [stop]);

  const run = useCallback(
    (request: WorkerRequest) => {
      stop();
      const task = request.mode;
      const fileName = request.name;
      setState({ status: 'running', task, fileName, bytes: 0, total: request.file.size });

      const instance = new Worker(new URL('../workers/fileStats.worker.ts', import.meta.url), { type: 'module' });
      worker.current = instance;
      instance.onmessage = ({ data }: MessageEvent<WorkerMessage>) => {
        // A message can still arrive from a worker that a newer run has replaced; ignore it.
        if (worker.current !== instance) return;
        if (data.type === 'progress') {
          setState((current) => (current.status === 'running' ? { ...current, bytes: data.bytes, total: data.total } : current));
          return;
        }
        stop();
        if (data.type === 'stats') setState({ status: 'stats', fileName, outcome: data.outcome });
        else if (data.type === 'preview') setState({ status: 'preview', fileName, outcome: data.outcome });
        else setState({ status: 'failed', message: data.message });
      };
      instance.onerror = () => {
        if (worker.current !== instance) return;
        stop();
        setState({ status: 'failed', message: 'The background worker stopped unexpectedly. The file may be too large for this browser tab.' });
      };
      instance.postMessage(request);
    },
    [stop],
  );

  const cancel = useCallback(() => {
    stop();
    setState({ status: 'cancelled' });
  }, [stop]);

  return { state, run, cancel };
}
