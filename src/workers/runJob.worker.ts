import { runJob, type Job, type JobOutcome } from './runJob';

export interface JobRequest {
  job: Job;
  file: Blob;
}

export type JobMessage =
  | { type: 'progress'; bytes: number; total: number }
  | { type: 'running' }
  | { type: 'done'; outcome: JobOutcome };

const scope = self as unknown as {
  onmessage: ((event: MessageEvent<JobRequest>) => void) | null;
  postMessage(message: JobMessage): void;
};

scope.onmessage = async ({ data }) => {
  const outcome = await runJob(
    data.job,
    data.file,
    (bytes, total) => scope.postMessage({ type: 'progress', bytes, total }),
    () => scope.postMessage({ type: 'running' }),
  );
  scope.postMessage({ type: 'done', outcome });
};
