import { readMtCalls, type MtCallSet } from '../core/mtdna/calls';
import { openLines } from '../core/parse/openLines';
import { errorMessage } from '../lib/errorMessage';

export type MtCallsReply = { ok: true; set: MtCallSet } | { ok: false; message: string };

const scope = self as unknown as {
  onmessage: ((event: MessageEvent<Blob>) => void) | null;
  postMessage(message: MtCallsReply): void;
};

/** Reads a VCF or mutserve file off the main thread, so a whole-genome VCF does not freeze the page. */
scope.onmessage = async ({ data }) => {
  try {
    const { lines } = await openLines(data);
    scope.postMessage({ ok: true, set: await readMtCalls(lines) });
  } catch (error) {
    scope.postMessage({ ok: false, message: errorMessage(error) });
  }
};
