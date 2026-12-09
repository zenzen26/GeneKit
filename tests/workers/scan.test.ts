import { describe, expect, it } from 'vitest';
import scanFastq from '../fixtures/scan_fastq.json';
import scanFasta from '../fixtures/scan_fasta.json';
import vcfFixtures from '../fixtures/vcf.json';
import { parseFastq } from '../../src/core/parse/fastq';
import { createFastqStats } from '../../src/core/stats/fastqStats';
import { previewFile, scanStats } from '../../src/workers/scan';

const blobOf = (text: string) => new Blob([text]);

async function gzipBlob(source: Blob): Promise<Blob> {
  return new Response(source.stream().pipeThrough(new CompressionStream('gzip'))).blob();
}

function directStats(text: string) {
  const stats = createFastqStats();
  for (const record of parseFastq(text)) stats.add(record);
  return stats.result();
}

const variable = scanFastq[1];

describe('scanStats on FASTQ', () => {
  it('matches the in-memory statistics for a plain file', async () => {
    const outcome = await scanStats(blobOf(variable.text));
    expect(outcome).toMatchObject({ kind: 'fastq', gzip: false, error: undefined });
    expect(outcome.kind === 'fastq' && outcome.stats).toEqual(directStats(variable.text));
  });

  it('gives identical statistics for a gzipped file', async () => {
    const outcome = await scanStats(await gzipBlob(blobOf(variable.text)));
    expect(outcome.gzip).toBe(true);
    expect(outcome.kind === 'fastq' && outcome.stats).toEqual(directStats(variable.text));
  });

  it('reads concatenated gzip members (as BGZF files are)', async () => {
    const lines = variable.text.split('\n');
    const half = Math.floor(lines.length / 8) * 4;
    const first = lines.slice(0, half).join('\n') + '\n';
    const second = lines.slice(half).join('\n');
    const joined = new Blob([await gzipBlob(blobOf(first)), await gzipBlob(blobOf(second))]);
    const outcome = await scanStats(joined);
    expect(outcome.error).toBeUndefined();
    expect(outcome.kind === 'fastq' && outcome.stats).toEqual(directStats(variable.text));
  });

  it('handles every fixture file', async () => {
    for (const { text, expected } of scanFastq) {
      const outcome = await scanStats(blobOf(text));
      expect(outcome.kind === 'fastq' && outcome.stats.reads).toBe(expected.reads);
    }
  });

  it('reports progress that never goes backwards and ends at the file size', async () => {
    const blob = await gzipBlob(blobOf(scanFastq[0].text.repeat(200)));
    const seen: [number, number][] = [];
    await scanStats(blob, (bytes, total) => seen.push([bytes, total]));
    expect(seen.length).toBeGreaterThan(0);
    expect(seen.at(-1)).toEqual([blob.size, blob.size]);
    seen.forEach(([bytes, total], i) => {
      expect(total).toBe(blob.size);
      expect(bytes).toBeLessThanOrEqual(total);
      if (i > 0) expect(bytes).toBeGreaterThanOrEqual(seen[i - 1][0]);
    });
  });
});

describe('scanStats reports damage with the line number and keeps partial results', () => {
  it('flags a quality line of the wrong length', async () => {
    const outcome = await scanStats(blobOf('@a\nACGT\n+\nIIII\n@b\nACGT\n+\nIII\n@c\nAC\n+\nII\n'));
    expect(outcome.error).toMatchObject({ line: 8 });
    expect(outcome.error?.message).toMatch(/^Line 8: .*different sequence and quality lengths \(4 and 3\)/);
    expect(outcome.kind === 'fastq' && outcome.stats.reads).toBe(1);
  });

  it('flags a missing "+" line', async () => {
    const outcome = await scanStats(blobOf('@a\nACGT\nIIII\nIIII\n'));
    expect(outcome.error).toMatchObject({ line: 3 });
    expect(outcome.error?.message).toMatch(/missing the "\+" line/);
  });

  it('flags a record that does not start with "@"', async () => {
    const outcome = await scanStats(blobOf('@a\nACGT\n+\nIIII\nb\nACGT\n+\nIIII\n'));
    expect(outcome.error).toMatchObject({ line: 5 });
  });

  it('flags a file cut off mid-record', async () => {
    const outcome = await scanStats(blobOf('@a\nACGT\n+\nIIII\n@b\nACGT\n'));
    expect(outcome.error).toMatchObject({ line: 5 });
    expect(outcome.error?.message).toMatch(/ended in the middle of a record/);
    expect(outcome.kind === 'fastq' && outcome.stats.reads).toBe(1);
  });

  it('flags a truncated gzip file without throwing', async () => {
    const gz = await gzipBlob(blobOf(scanFastq[0].text.repeat(50)));
    const cut = gz.slice(0, gz.size - 40);
    const outcome = await scanStats(cut);
    expect(outcome.gzip).toBe(true);
    expect(outcome.error?.message).toMatch(/gzip/);
  });

  it('flags gzip data that is garbage after the magic bytes', async () => {
    const outcome = await scanStats(new Blob([new Uint8Array([0x1f, 0x8b, 8, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])]));
    expect(outcome.error?.message).toMatch(/gzip/);
  });

  it('rejects files that are neither FASTA nor FASTQ', async () => {
    expect((await scanStats(blobOf('hello world\n'))).error?.message).toMatch(/does not look like FASTA/);
    expect((await scanStats(blobOf(''))).error?.message).toMatch(/does not look like FASTA/);
  });
});

describe('scanStats on FASTA', () => {
  it.each(scanFasta)('$name', async ({ text, expected }) => {
    const outcome = await scanStats(blobOf(text));
    expect(outcome.kind).toBe('fasta');
    if (outcome.kind === 'fasta') {
      expect(outcome.stats.sequences).toBe(expected.sequences);
      expect(outcome.stats.totalLength).toBe(expected.totalLength);
      expect(outcome.stats.n50).toBe(expected.n50);
    }
  });

  it('reads a gzipped FASTA', async () => {
    const outcome = await scanStats(await gzipBlob(blobOf(scanFasta[1].text)));
    expect(outcome.kind === 'fasta' && outcome.stats.sequences).toBe(scanFasta[1].expected.sequences);
  });
});

describe('previewFile', () => {
  it('returns the first reads with lengths and truncated sequence and quality', async () => {
    const outcome = await previewFile(blobOf(variable.text), 3);
    const expected = parseFastq(variable.text).slice(0, 3);
    expect(outcome.truncated).toBe(true);
    expect(outcome.records.map((r) => r.id)).toEqual(expected.map((r) => r.id));
    expect(outcome.records.map((r) => r.length)).toEqual(expected.map((r) => r.sequence.length));
    expect(outcome.records[0].sequence).toBe(expected[0].sequence.slice(0, 120));
    expect(outcome.records[0].quality).toBe(expected[0].quality.slice(0, 120));
  });

  it('is not truncated when the file has fewer reads than requested', async () => {
    const outcome = await previewFile(blobOf('@a\nAC\n+\nII\n'), 10);
    expect(outcome).toMatchObject({ truncated: false, error: undefined });
    expect(outcome.records).toHaveLength(1);
  });

  it('works through gzip', async () => {
    const outcome = await previewFile(await gzipBlob(blobOf(variable.text)), 2);
    expect(outcome.gzip).toBe(true);
    expect(outcome.records).toHaveLength(2);
  });

  it('previews FASTA with full lengths but short sequence snippets', async () => {
    const text = `>long first\n${'ACGT'.repeat(100)}\n${'ACGT'.repeat(100)}\n>second\nAC\n>third\nGG\n`;
    const outcome = await previewFile(blobOf(text), 2);
    expect(outcome.kind).toBe('fasta');
    expect(outcome.truncated).toBe(true);
    expect(outcome.records).toEqual([
      { id: 'long', length: 800, sequence: 'ACGT'.repeat(30) },
      { id: 'second', length: 2, sequence: 'AC' },
    ]);
  });

  it('keeps the reads it found when a later record is damaged', async () => {
    const outcome = await previewFile(blobOf('@a\nACGT\n+\nIIII\n@b\nACGT\n+\nIII\n'), 10);
    expect(outcome.records).toHaveLength(1);
    expect(outcome.error).toMatchObject({ line: 8 });
  });

  it('stops reading the file once it has enough reads', async () => {
    const chunk = new TextEncoder().encode('@r\nACGT\n+\nIIII\n'.repeat(2000));
    let pulls = 0;
    let cancelled = false;
    const huge = {
      size: 50_000_000_000,
      slice: () => ({ arrayBuffer: async () => new Uint8Array([64, 10]).buffer }),
      stream: () =>
        new ReadableStream<Uint8Array>({
          pull(controller) {
            pulls++;
            controller.enqueue(chunk);
          },
          cancel() {
            cancelled = true;
          },
        }),
    } as unknown as Blob;

    const outcome = await previewFile(huge, 5);
    expect(outcome.records).toHaveLength(5);
    expect(pulls).toBeLessThan(20);
    expect(cancelled).toBe(true);
  });
});

describe('VCF files', () => {
  const { text, summary, samples, records } = vcfFixtures[0];

  it('computes the same summary as the in-memory code', async () => {
    const outcome = await scanStats(blobOf(text));
    expect(outcome.kind).toBe('vcf');
    if (outcome.kind !== 'vcf') return;
    expect(outcome.error).toBeUndefined();
    expect(outcome.stats.variants).toBe(summary.variants);
    expect(outcome.stats.pass).toBe(summary.pass);
    expect(outcome.stats.transitions).toBe(summary.transitions);
    expect(outcome.stats.transversions).toBe(summary.transversions);
    expect(Object.fromEntries(outcome.stats.chromosomes)).toEqual(summary.chromosomes);
    expect(outcome.stats.samples).toEqual(samples);
  });

  it('reads a gzipped VCF', async () => {
    const outcome = await scanStats(await gzipBlob(blobOf(text)));
    expect(outcome.gzip).toBe(true);
    expect(outcome.kind === 'vcf' && outcome.stats.variants).toBe(summary.variants);
  });

  it('recognises a VCF that starts at the column header line', async () => {
    const outcome = await scanStats(blobOf('#CHROM\tPOS\tID\tREF\tALT\tQUAL\tFILTER\tINFO\nchr1\t5\t.\tA\tG\t.\t.\t.\n'));
    expect(outcome.kind === 'vcf' && outcome.stats.variants).toBe(1);
  });

  it('reports a damaged record with its line number and keeps the earlier variants', async () => {
    const lines = text.split('\n');
    const firstRecord = lines.findIndex((line) => line && !line.startsWith('#'));
    lines.splice(firstRecord + 3, 0, 'chr1\t7\t.');
    const outcome = await scanStats(blobOf(lines.join('\n')));
    expect(outcome.error?.line).toBe(firstRecord + 4);
    expect(outcome.kind === 'vcf' && outcome.stats.variants).toBe(3);
  });

  it('previews the first variants without reading the whole file', async () => {
    const outcome = await previewFile(blobOf(text), 5);
    expect(outcome.kind).toBe('vcf');
    expect(outcome.truncated).toBe(true);
    expect(outcome.samples).toEqual(samples);
    expect(outcome.variants).toHaveLength(5);
    expect(outcome.variants.map((v) => [v.chrom, v.pos, v.ref])).toEqual(records.slice(0, 5).map((r) => [r.chrom, r.pos, r.ref]));
    expect(outcome.variants[0].type).toBe(records[0].type);
    expect(outcome.records).toEqual([]);
  });

  it('shortens very long alleles in the preview', async () => {
    const long = 'A'.repeat(200);
    const outcome = await previewFile(blobOf(`#CHROM\tPOS\tID\tREF\tALT\tQUAL\tFILTER\tINFO\nchr1\t5\t.\tA\t${long}\t.\t.\t.\n`), 3);
    expect(outcome.variants[0].alt).toHaveLength(60);
    expect(outcome.variants[0].alt.endsWith('…')).toBe(true);
  });

  it('now mentions VCF when a file is not recognised', async () => {
    expect((await scanStats(blobOf('hello\n'))).error?.message).toMatch(/FASTA.*FASTQ.*VCF/);
  });
});

describe('File Check on GenBank, GFF and BED', () => {
  it('detects GenBank and matches Biopython record by record', async () => {
    const { default: fixtures } = await import('../fixtures/genbank.json');
    const fixture = fixtures[1];
    const outcome = await scanStats(blobOf(fixture.text));
    expect(outcome.kind).toBe('genbank');
    if (outcome.kind !== 'genbank') return;
    expect(outcome.stats.records).toBe(fixture.records.length);
    expect(outcome.stats.totalLength).toBe(fixture.records.reduce((sum, r) => sum + r.sequence.length, 0));
    expect(outcome.stats.features).toBe(fixture.records.reduce((sum, r) => sum + r.features.length, 0));
    const preview = await previewFile(blobOf(fixture.text), 2);
    expect(preview).toMatchObject({ kind: 'genbank', truncated: true });
    expect(preview.records.map((r) => [r.id, r.length])).toEqual(fixture.records.slice(0, 2).map((r) => [r.name, r.sequence.length]));
    expect(preview.records[0].sequence).toBe(fixture.records[0].sequence.slice(0, 120).toLowerCase());
  });

  it('detects GFF behind comment lines and BED behind a track line, gzipped too', async () => {
    const gff = '# made with a tool\n#!processor x\nchr1\tsrc\tgene\t1\t100\t.\t+\t.\tID=g1\nchr1\tsrc\texon\t1\t50\t.\t+\t.\tParent=g1\n';
    const gffOutcome = await scanStats(await gzipBlob(blobOf(gff)));
    expect(gffOutcome).toMatchObject({ kind: 'gff', gzip: true });
    if (gffOutcome.kind === 'gff') expect(gffOutcome.stats.features).toBe(2);
    const bed = 'track name=peaks\nchr1\t0\t10\tp1\nchr2\t5\t25\tp2\n';
    const bedOutcome = await scanStats(blobOf(bed));
    expect(bedOutcome.kind === 'bed' && bedOutcome.stats).toMatchObject({ intervals: 2, length: { total: 30 } });
    const preview = await previewFile(blobOf(bed), 1);
    expect(preview).toMatchObject({ kind: 'bed', truncated: true, features: [{ seqid: 'chr1', start: 0, end: 10, name: 'p1' }] });
  });

  it('reports a bad line with its number and keeps the counts before it', async () => {
    const outcome = await scanStats(blobOf('chr1\t0\t10\nchr1\t20\t5\nchr1\t0\t1\n'));
    expect(outcome.kind).toBe('bed');
    expect(outcome.error).toMatchObject({ line: 2 });
    if (outcome.kind === 'bed') expect(outcome.stats.intervals).toBe(1);
  });

  it('still says when a file is none of these', async () => {
    const outcome = await scanStats(blobOf('just some words\n'));
    expect(outcome.kind).toBe('unknown');
    expect(outcome.error?.message).toMatch(/GenBank .*GFF .*BED/);
  });
});
