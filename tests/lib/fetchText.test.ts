import { afterEach, describe, expect, it, vi } from 'vitest';
import { FetchTextError, fetchTextWithLimit } from '../../src/lib/fetchText';

function mockFetch(response: Response | Error) {
  const fn = vi.fn<(input: URL) => Promise<Response>>(async () => {
    if (response instanceof Error) throw response;
    return response;
  });
  vi.stubGlobal('fetch', fn);
  return fn;
}

afterEach(() => vi.unstubAllGlobals());

describe('fetchTextWithLimit', () => {
  it('returns the body text', async () => {
    mockFetch(new Response('>a\nACGT\n'));
    expect(await fetchTextWithLimit('https://example.com/a.fasta', 1000)).toBe('>a\nACGT\n');
  });

  it('trims whitespace around the URL', async () => {
    const fn = mockFetch(new Response('ACGT'));
    await fetchTextWithLimit('  https://example.com/a.fasta \n', 1000);
    expect(String(fn.mock.calls[0][0])).toBe('https://example.com/a.fasta');
  });

  it('decodes multi-byte characters split across chunks', async () => {
    const bytes = new TextEncoder().encode('é>');
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(bytes.slice(0, 1));
        controller.enqueue(bytes.slice(1));
        controller.close();
      },
    });
    mockFetch(new Response(stream));
    expect(await fetchTextWithLimit('https://example.com/x', 1000)).toBe('é>');
  });

  it.each(['not a url', 'example.com/a.fasta', ''])('rejects the invalid URL %j', async (url) => {
    const fn = mockFetch(new Response(''));
    await expect(fetchTextWithLimit(url, 1000)).rejects.toThrow(/not a valid URL/);
    expect(fn).not.toHaveBeenCalled();
  });

  it.each(['file:///etc/passwd', 'ftp://example.com/a', 'javascript:alert(1)', 'data:text/plain,ACGT'])(
    'rejects the non-http scheme %s',
    async (url) => {
      const fn = mockFetch(new Response(''));
      await expect(fetchTextWithLimit(url, 1000)).rejects.toThrow(/http and https/);
      expect(fn).not.toHaveBeenCalled();
    },
  );

  it('rejects up front when content-length is over the limit', async () => {
    mockFetch(new Response('x', { headers: { 'content-length': '5000' } }));
    await expect(fetchTextWithLimit('https://example.com/big', 1000)).rejects.toThrow(/larger than/);
  });

  it('stops reading when the stream exceeds the limit', async () => {
    mockFetch(new Response('A'.repeat(5000)));
    await expect(fetchTextWithLimit('https://example.com/big', 1000)).rejects.toThrow(/larger than/);
  });

  it('reports HTTP errors with the status', async () => {
    mockFetch(new Response('nope', { status: 404 }));
    await expect(fetchTextWithLimit('https://example.com/missing', 1000)).rejects.toThrow(/responded with 404/);
  });

  it('explains network and CORS failures', async () => {
    mockFetch(new TypeError('Failed to fetch'));
    const error = await fetchTextWithLimit('https://example.com/a', 1000).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(FetchTextError);
    expect((error as Error).message).toMatch(/CORS/);
  });
});
