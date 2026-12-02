import { describe, expect, it } from 'vitest';
import { scanStats } from '../../src/workers/scan';

const MB = 1024 * 1024;
const TARGET_PLAIN_MB = Number(process.env.GENEKIT_PERF_MB ?? 1024);
const TARGET_GZIP_MB = Number(process.env.GENEKIT_PERF_GZ_MB ?? 400);

function makeChunk(): Uint8Array {
  const bases = 'ACGT';
  let text = '';
  for (let i = 0; i < 4000; i++) {
    let sequence = '';
    let quality = '';
    for (let j = 0; j < 150; j++) {
      sequence += bases[(i * 7 + j * 13 + (i >> 3)) & 3];
      quality += String.fromCharCode(33 + 20 + ((i + j) % 21));
    }
    text += `@read${i} lane:${i % 4}\n${sequence}\n+\n${quality}\n`;
  }
  return new TextEncoder().encode(text);
}

function fakeFile(targetBytes: number, gzip: boolean): { file: Blob; produced: () => number } {
  const chunk = makeChunk();
  let produced = 0;
  let source = new ReadableStream<Uint8Array>({
    pull(controller) {
      if (produced >= targetBytes) {
        controller.close();
        return;
      }
      produced += chunk.byteLength;
      controller.enqueue(chunk);
    },
  });
  if (gzip) source = source.pipeThrough(new CompressionStream('gzip') as unknown as TransformStream<Uint8Array, Uint8Array>);

  const file = {
    size: targetBytes,
    slice: () => ({ arrayBuffer: async () => new Uint8Array(gzip ? [0x1f, 0x8b] : [64, 10]).buffer }),
    stream: () => source,
  } as unknown as Blob;
  return { file, produced: () => produced };
}

async function measure(label: string, targetMb: number, gzip: boolean) {
  if (global.gc) global.gc();
  const baseline = process.memoryUsage();
  let peakRss = baseline.rss;
  let peakHeap = baseline.heapUsed;
  const sampler = setInterval(() => {
    const usage = process.memoryUsage();
    peakRss = Math.max(peakRss, usage.rss);
    peakHeap = Math.max(peakHeap, usage.heapUsed);
  }, 100);

  const { file, produced } = fakeFile(targetMb * MB, gzip);
  const started = performance.now();
  const outcome = await scanStats(file);
  const seconds = (performance.now() - started) / 1000;
  clearInterval(sampler);

  const reads = outcome.kind === 'fastq' ? outcome.stats.reads : 0;
  const rssGrowthMb = (peakRss - baseline.rss) / MB;
  const heapGrowthMb = (peakHeap - baseline.heapUsed) / MB;
  console.log(
    `[perf] ${label}: ${(produced() / MB).toFixed(0)} MB decompressed, ${reads.toLocaleString()} reads in ${seconds.toFixed(1)} s ` +
      `(${(produced() / MB / seconds).toFixed(0)} MB/s); peak RSS growth ${rssGrowthMb.toFixed(0)} MB, peak heap growth ${heapGrowthMb.toFixed(0)} MB`,
  );
  return { outcome, rssGrowthMb, heapGrowthMb };
}

describe.skipIf(!process.env.GENEKIT_PERF)('memory stays flat on very large files (opt-in: GENEKIT_PERF=1)', () => {
  it('scans a plain FASTQ', async () => {
    const { outcome, rssGrowthMb } = await measure('plain', TARGET_PLAIN_MB, false);
    expect(outcome.error).toBeUndefined();
    expect(rssGrowthMb).toBeLessThan(300);
  }, 900_000);

  it('scans a gzipped FASTQ', async () => {
    const { outcome, rssGrowthMb } = await measure('gzip', TARGET_GZIP_MB, true);
    expect(outcome.error).toBeUndefined();
    expect(rssGrowthMb).toBeLessThan(300);
  }, 900_000);
});
