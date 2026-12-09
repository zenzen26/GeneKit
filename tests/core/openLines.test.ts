import { gzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { openLines } from '../../src/core/parse/openLines';

// The 28-byte empty block that ends every bgzip (BGZF) file.
const BGZF_EOF = Uint8Array.from([0x1f, 0x8b, 8, 4, 0, 0, 0, 0, 0, 0xff, 6, 0, 0x42, 0x43, 2, 0, 0x1b, 0, 3, 0, 0, 0, 0, 0, 0, 0, 0, 0]);

const join = (...parts: Uint8Array[]) => Uint8Array.from(parts.flatMap((part) => [...part]));
const collect = async (file: Blob) => {
  const { lines } = await openLines(file);
  const out: string[] = [];
  for await (const line of lines) out.push(line);
  return out;
};

describe('openLines with gzip', () => {
  it('reads a single member', async () => {
    expect(await collect(new Blob([gzipSync('a\nb\n')]))).toEqual(['a', 'b']);
  });

  it('reads several members as one stream, with a line split across two members', async () => {
    const file = new Blob([join(gzipSync('one\ntw'), gzipSync('o\nthree\n'), gzipSync('four\n'))]);
    expect(await collect(file)).toEqual(['one', 'two', 'three', 'four']);
  });

  it('reads bgzip-style output that ends with the empty EOF block', async () => {
    expect(await collect(new Blob([join(gzipSync('x\ny\n'), gzipSync('z\n'), BGZF_EOF)]))).toEqual(['x', 'y', 'z']);
  });

  it('fails clearly on truncated gzip data', async () => {
    const whole = gzipSync('some text that is long enough to need compressing '.repeat(50));
    await expect(collect(new Blob([whole.subarray(0, whole.length - 20)]))).rejects.toThrow(/unexpected EOF/);
  });

  it('reads plain text unchanged', async () => {
    expect(await collect(new Blob(['p\nq']))).toEqual(['p', 'q']);
  });
});
