import { useCallback, useEffect, useRef, useState } from 'react';
import type { Job, JobOutput } from '../workers/runJob';
import type { JobMessage } from '../workers/runJob.worker';

export type JobState =
  | { status: 'idle' }
  | { status: 'reading'; bytes: number; total: number }
  | { status: 'running' }
  | { status: 'done'; outputs: JobOutput[] }
  | { status: 'failed'; message: string }
  | { status: 'cancelled' };

/** Runs a tool or workflow on a file in a background worker, so the page stays responsive and can cancel. */
export function useToolJob() {
  const [state, setState] = useState<JobState>({ status: 'idle' });
  const worker = useRef<Worker | null>(null);

  const stop = useCallback(() => {
    worker.current?.terminate();
    worker.current = null;
  }, []);

  useEffect(() => stop, [stop]);

  const start = useCallback(
    (job: Job, file: Blob) => {
      stop();
      setState({ status: 'reading', bytes: 0, total: file.size });
      const instance = new Worker(new URL('../workers/runJob.worker.ts', import.meta.url), { type: 'module' });
      worker.current = instance;
      instance.onmessage = ({ data }: MessageEvent<JobMessage>) => {
        // A message can still arrive from a worker that a newer run has replaced; ignore it.
        if (worker.current !== instance) return;
        if (data.type === 'progress') setState((current) => (current.status === 'reading' ? { ...current, bytes: data.bytes, total: data.total } : current));
        else if (data.type === 'running') setState({ status: 'running' });
        else {
          stop();
          setState(data.outcome.ok ? { status: 'done', outputs: data.outcome.outputs } : { status: 'failed', message: data.outcome.message });
        }
      };
      instance.onerror = () => {
        if (worker.current !== instance) return;
        stop();
        setState({ status: 'failed', message: 'The background worker stopped, most likely because this file needs more memory than the browser tab allows. Try a smaller file, or use SeqKit or Biopython.' });
      };
      instance.postMessage({ job, file });
    },
    [stop],
  );

  const cancel = useCallback(() => {
    stop();
    setState({ status: 'cancelled' });
  }, [stop]);

  const reset = useCallback(() => {
    stop();
    setState({ status: 'idle' });
  }, [stop]);

  return { state, start, cancel, reset };
}
