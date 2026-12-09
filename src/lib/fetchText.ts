const TIMEOUT_MS = 20_000;

export class FetchTextError extends Error {
  constructor(
    message: string,
    /** The HTTP status, when the server answered with an error. */
    readonly status?: number,
  ) {
    super(message);
  }
}

/** Downloads a URL as a Blob, refusing past maxBytes. `timeoutMs` covers the whole download (20 s by default). */
export async function fetchBlobWithLimit(rawUrl: string, maxBytes: number, timeoutMs = TIMEOUT_MS): Promise<Blob> {
  let url: URL;
  try {
    url = new URL(rawUrl.trim());
  } catch {
    throw new FetchTextError('That is not a valid URL. Include the https:// part.');
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    throw new FetchTextError('Only http and https links are supported.');
  }

  let response: Response;
  try {
    response = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
  } catch {
    throw new FetchTextError(
      'Could not fetch that link. The site may not allow requests from other websites (CORS), the link may be http on an https page, or you may be offline. Download the file and use Load File instead.',
    );
  }
  if (!response.ok) throw new FetchTextError(`The server responded with ${response.status}.`, response.status);

  const tooLarge = () => new FetchTextError(`That file is larger than ${Math.round(maxBytes / 1024 / 1024)} MB. Use SeqKit or Biopython for files this big.`);
  const declared = Number(response.headers.get('content-length'));
  if (declared > maxBytes) throw tooLarge();

  const reader = response.body?.getReader();
  if (!reader) return response.blob();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      throw tooLarge();
    }
    chunks.push(value);
  }
  return new Blob(chunks as BlobPart[]);
}

export async function fetchTextWithLimit(rawUrl: string, maxBytes: number): Promise<string> {
  return new TextDecoder().decode(await (await fetchBlobWithLimit(rawUrl, maxBytes)).arrayBuffer());
}
