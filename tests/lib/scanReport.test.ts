import { describe, expect, it } from 'vitest';
import scanFastq from '../fixtures/scan_fastq.json';
import scanFasta from '../fixtures/scan_fasta.json';
import vcfFixtures from '../fixtures/vcf.json';
import { formatStatsReport } from '../../src/lib/scanReport';
import { scanStats } from '../../src/workers/scan';

const report = async (text: string, name: string) => formatStatsReport(name, await scanStats(new Blob([text])));

describe('formatStatsReport', () => {
  it('summarises a FASTQ file', async () => {
    const text = await report(scanFastq[0].text, 'reads.fastq');
    expect(text).toContain('File: reads.fastq (');
    expect(text).toContain('Format: FASTQ');
    expect(text).toContain(`Reads: ${scanFastq[0].expected.reads}`);
    expect(text).toContain('Quality encoding: Phred+33');
    expect(text).not.toContain('Problem:');
  });

  it('summarises a FASTA file', async () => {
    const text = await report(scanFasta[1].text, 'contigs.fa');
    expect(text).toContain('Format: FASTA (nucleotide)');
    expect(text).toContain(`Sequences: ${scanFasta[1].expected.sequences}`);
    expect(text).toContain('GC content:');
  });

  it('summarises a VCF file with variant types, Ts/Tv and chromosomes', async () => {
    const { text, summary } = vcfFixtures[0];
    const lines = (await report(text, 'calls.vcf')).split('\n');
    expect(lines).toContain('Format: VCF');
    expect(lines).toContain(`Variants: ${summary.variants}`);
    expect(lines.find((l) => l.startsWith('Ts/Tv of SNVs:'))).toContain(`${summary.transitions} transitions, ${summary.transversions} transversions`);
    expect(lines.find((l) => l.startsWith('Chromosomes:'))).toContain('chr1');
    expect(lines).toContain('Samples: 2');
  });

  it('includes the problem and its line when the file is damaged', async () => {
    const text = await report('@a\nACGT\n+\nIII\n', 'bad.fastq');
    expect(text).toContain('Problem: Line 4: record "a" has different sequence and quality lengths');
  });
});
