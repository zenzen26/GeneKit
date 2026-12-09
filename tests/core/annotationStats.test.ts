import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import genbankFixtures from '../fixtures/genbank.json';
import { parseGenBank } from '../../src/core/parse/genbank';
import { createBedStats, createGenBankStats, createGffStats, type GenBankRecordSummary } from '../../src/core/stats/annotationStats';

function readGenBank(text: string) {
  const stats = createGenBankStats();
  const records: GenBankRecordSummary[] = [];
  text.split(/\r?\n/).forEach((line, i) => {
    const done = stats.pushLine(line, i + 1);
    if (done) records.push(done);
  });
  const last = stats.end();
  if (last) records.push(last);
  return { records, stats: stats.result() };
}

describe('GenBank statistics agree with Biopython', () => {
  genbankFixtures.forEach((fixture, index) => {
    it(`file ${index + 1}: records, sequence lengths and features per type`, () => {
      const { records, stats } = readGenBank(fixture.text);
      expect(records.map((r) => r.name)).toEqual(fixture.records.map((r) => r.name));
      expect(records.map((r) => r.sequenceLength)).toEqual(fixture.records.map((r) => r.sequence.length));
      expect(records.map((r) => r.declaredLength)).toEqual(fixture.records.map((r) => r.sequence.length));
      expect(records.map((r) => r.features)).toEqual(fixture.records.map((r) => r.features.length));
      const types = new Map<string, number>();
      for (const record of fixture.records) for (const feature of record.features) types.set(feature.type, (types.get(feature.type) ?? 0) + 1);
      expect(new Map(stats.featuresByType)).toEqual(types);
      expect(stats.lengthMismatches).toEqual([]);
    });
  });

  it('reads the NCBI mtDNA record like GeneKit’s full GenBank parser', () => {
    const text = readFileSync(new URL('../fixtures/NC_012920.1.gb', import.meta.url), 'utf8');
    const [parsed] = parseGenBank(text);
    const { records, stats } = readGenBank(text);
    expect(records).toHaveLength(1);
    expect(records[0]).toMatchObject({ name: 'NC_012920', declaredLength: 16569, sequenceLength: 16569, molecule: 'DNA', features: parsed.features.length });
    expect(records[0].definition).toBe('Homo sapiens mitochondrion, complete genome.');
    expect(records[0].start).toBe(parsed.sequence.slice(0, 120).toLowerCase());
    expect(stats.organisms).toEqual([['Homo sapiens', 1]]);
  });

  it('flags a sequence shorter than its LOCUS line, and a record without ORIGIN', () => {
    const text = 'LOCUS       A                 10 bp    DNA     linear\nORIGIN\n        1 acgtacg\n//\nLOCUS       B                 5 aa\nCONTIG      join(X:1..5)\n//\n';
    const { stats } = readGenBank(text);
    expect(stats.lengthMismatches).toEqual([{ name: 'A', declared: 10, actual: 7 }]);
    expect(stats.withoutSequence).toBe(1);
    expect(stats.byMolecule).toEqual([['DNA', 1], ['protein', 1]]);
  });

  it('refuses text that is not GenBank, with the line number', () => {
    expect(() => readGenBank('hello\n')).toThrow(/must start with a LOCUS line/);
    expect(() => readGenBank('LOCUS       A   long DNA\n')).toThrow(/should give a length/);
  });
});

const gff = [
  '##gff-version 3',
  'chr1\tsrc\tgene\t100\t200\t.\t+\t.\tID=g1;Name=ABC1',
  'chr1\tsrc\tmRNA\t100\t200\t.\t+\t.\tID=t1;Parent=g1',
  'chr1\tsrc\texon\t100\t150\t.\t+\t.\tParent=t1',
  'chr2\tsrc\tgene\t5\t5\t.\t-\t.\tID=g2;Name=caf%C3%A9',
  '##FASTA',
  '>chr1',
  'ACGT',
];

describe('GFF statistics', () => {
  const run = (lines: string[]) => {
    const stats = createGffStats();
    const rows = lines.map((line, i) => stats.pushLine(line, i + 1)).filter((row) => row !== null);
    return { rows, stats: stats.result() };
  };

  it('counts features by type, sequence and strand, with lengths, and stops at ##FASTA', () => {
    const { rows, stats } = run(gff);
    expect(stats).toMatchObject({
      dialect: 'gff3',
      features: 4,
      byType: [['gene', 2], ['exon', 1], ['mRNA', 1]],
      bySequence: [['chr1', 3], ['chr2', 1]],
      strands: { '+': 3, '-': 1, '.': 0, '?': 0 },
      length: { total: 101 + 101 + 51 + 1, min: 1, max: 101, mean: 254 / 4 },
      embeddedFasta: true,
    });
    expect(rows.map((row) => row.name)).toEqual(['ABC1', 't1', '', 'café']);
  });

  it('recognises GTF by its attributes', () => {
    const { rows, stats } = run(['chr1\tsrc\texon\t1\t10\t.\t+\t.\tgene_id "G1"; transcript_id "T1"; gene_name "Abc";']);
    expect(stats.dialect).toBe('gtf');
    expect(rows[0].name).toBe('Abc');
  });

  it('names the line of a bad feature and keeps what came before', () => {
    const stats = createGffStats();
    stats.pushLine(gff[1], 2);
    expect(() => stats.pushLine('chr1\tsrc\tgene\t200\t100\t.\t+\t.\t.', 3)).toThrow(/Line 3: .*end cannot come before the start/);
    expect(() => stats.pushLine('chr1\tsrc\tgene\tx\t100\t.\t+\t.\t.', 4)).toThrow(/whole numbers/);
    expect(() => stats.pushLine('chr1 src gene 1 100', 5)).toThrow(/9 tab-separated columns/);
    expect(() => stats.pushLine('chr1\tsrc\tgene\t1\t100\t.\tforward\t.\t.', 6)).toThrow(/strand must be/);
    expect(stats.result().features).toBe(1);
  });
});

describe('BED statistics', () => {
  const run = (lines: string[]) => {
    const stats = createBedStats();
    const rows = lines.map((line, i) => stats.pushLine(line, i + 1)).filter((row) => row !== null);
    return { rows, stats: stats.result() };
  };

  it('counts intervals (0-based, half-open), chromosomes, strands and columns, skipping headers', () => {
    const { rows, stats } = run(['track name=test', '# comment', 'chr1\t0\t100\tpeak1\t0\t+', 'chr1\t50\t60\tpeak2\t0\t-', 'chrX\t10\t10', '']);
    expect(stats).toEqual({
      intervals: 3,
      byChromosome: [['chr1', 2], ['chrX', 1]],
      length: { total: 110, min: 0, max: 100, mean: 110 / 3 },
      strands: { '+': 1, '-': 1, '.': 0, none: 1 },
      columns: { min: 3, max: 6 },
    });
    expect(rows.map((row) => row.name)).toEqual(['peak1', 'peak2', '']);
  });

  it('accepts space-separated BED and refuses bad lines with their line number', () => {
    expect(run(['chr1 5 10']).stats.intervals).toBe(1);
    expect(() => run(['chr1\t10\t5'])).toThrow(/Line 1: the end \(5\) comes before the start \(10\)/);
    expect(() => run(['chr1\t10'])).toThrow(/at least 3 columns/);
    expect(() => run(['chr1\tten\t20'])).toThrow(/whole numbers/);
    expect(() => run(['chr1\t1\t20\tx\t0\tplus'])).toThrow(/strand \(column 6\)/);
  });
});
