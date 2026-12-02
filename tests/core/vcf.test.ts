import { describe, expect, it } from 'vitest';
import vcfFixtures from '../fixtures/vcf.json';
import { FormatError } from '../../src/core/parse/FormatError';
import { createVcfReader, parseVcf } from '../../src/core/parse/vcf';
import { altType, isTransition, recordType } from '../../src/core/variants/classify';
import { alleleFractionOf, depthOf, passesFilter, type VariantFilter } from '../../src/core/variants/filter';
import { createVcfSummary } from '../../src/core/variants/summary';

const cases = vcfFixtures.map((fixture, i) => ({ ...fixture, name: `file ${i + 1} (${fixture.samples.length} samples)` }));

describe('VCF parser matches vcfpy', () => {
  it.each(cases)('$name', ({ text, samples, contigs, infoIds, formatIds, filterIds, records }) => {
    const { header, records: parsed } = parseVcf(text);
    expect(header.fileFormat).toBe('VCFv4.2');
    expect(header.samples).toEqual(samples);
    expect(header.contigs).toEqual(contigs);
    expect(Object.keys(header.info)).toEqual(infoIds);
    expect(Object.keys(header.format)).toEqual(formatIds);
    expect(Object.keys(header.filters)).toEqual(filterIds);

    expect(parsed).toHaveLength(records.length);
    parsed.forEach((record, i) => {
      const expected = records[i];
      expect({ chrom: record.chrom, pos: record.pos, id: record.id, ref: record.ref, alt: record.alt, qual: record.qual, filter: record.filter }).toEqual({
        chrom: expected.chrom,
        pos: expected.pos,
        id: expected.id,
        ref: expected.ref,
        alt: expected.alt,
        qual: expected.qual,
        filter: expected.filter,
      });
      expect(record.info).toEqual(expected.info);
      expect(record.format).toEqual(expected.format);
      expect(record.samples).toEqual(expected.samples);
    });
  });
});

describe('variant classification matches vcfpy', () => {
  it.each(cases)('$name', ({ records }) => {
    for (const expected of records) {
      expect(expected.alt.map((alt) => altType(expected.ref, alt))).toEqual(expected.altTypes);
      expect(recordType(expected)).toBe(expected.type);
    }
  });

  it('recognises transitions', () => {
    expect(isTransition('A', 'G')).toBe(true);
    expect(isTransition('c', 't')).toBe(true);
    expect(isTransition('A', 'C')).toBe(false);
    expect(isTransition('A', 'A')).toBe(false);
  });

  it('treats symbolic and breakend alleles as other', () => {
    expect(altType('A', '<DEL>')).toBe('other');
    expect(altType('A', 'G]chr2:100]')).toBe('other');
    expect(altType('A', '*')).toBe('other');
  });
});

describe('VCF summary', () => {
  it.each(cases)('$name', ({ text, summary }) => {
    const accumulator = createVcfSummary();
    for (const record of parseVcf(text).records) accumulator.add(record);
    const result = accumulator.result();
    expect(result.variants).toBe(summary.variants);
    expect(Object.fromEntries(Object.entries(result.byType).filter(([, n]) => n > 0))).toEqual(summary.byType);
    expect(result.pass).toBe(summary.pass);
    expect(result.notPass).toBe(summary.variants - summary.pass);
    expect(result.transitions).toBe(summary.transitions);
    expect(result.transversions).toBe(summary.transversions);
    expect(result.tsTv).toBe(summary.transversions === 0 ? null : summary.transitions / summary.transversions);
    expect(Object.fromEntries(result.chromosomes)).toEqual(summary.chromosomes);
  });
});

describe('variant filters', () => {
  it.each(cases)('$name', ({ text, filters }) => {
    const records = parseVcf(text).records;
    for (const { spec, indices } of filters) {
      const passed = records.flatMap((record, i) => (passesFilter(record, spec as VariantFilter) ? [i] : []));
      expect(passed, JSON.stringify(spec)).toEqual(indices);
    }
  });

  const [record] = parseVcf(
    ['##INFO=<ID=DP,Number=1,Type=Integer,Description="d">', '##FORMAT=<ID=VAF,Number=A,Type=Float,Description="v">', '#CHROM\tPOS\tID\tREF\tALT\tQUAL\tFILTER\tINFO\tFORMAT\ts', 'chrM\t5\t.\tA\tG\t40\tPASS\t.\tGT:DP:VAF\t0/1:12:0.08'].join('\n'),
  ).records;

  it('falls back to sample fields for depth and allele fraction', () => {
    expect(depthOf(record)).toBe(12);
    expect(alleleFractionOf(record)).toBe(0.08);
  });

  it('excludes records that lack the field being filtered on', () => {
    const noFields = parseVcf('#CHROM\tPOS\tID\tREF\tALT\tQUAL\tFILTER\tINFO\nchr1\t1\t.\tA\tG\t.\t.\t.').records[0];
    expect(passesFilter(noFields, { minDepth: 1 })).toBe(false);
    expect(passesFilter(noFields, { minAlleleFraction: 0 })).toBe(false);
    expect(passesFilter(noFields, { minQual: 0 })).toBe(false);
    expect(passesFilter(noFields, {})).toBe(true);
  });
});

describe('VCF parser edge cases', () => {
  it('reports the line number of a short record', () => {
    const reader = createVcfReader();
    reader.push('##fileformat=VCFv4.2');
    reader.push('#CHROM\tPOS\tID\tREF\tALT\tQUAL\tFILTER\tINFO');
    expect(() => reader.push('chr1\t5\t.\tA\tG')).toThrow(/^Line 3: a VCF record needs at least 8 tab-separated columns, but this has 5\./);
    try {
      reader.push('chr1\t5\t.\tA\tG');
    } catch (error) {
      expect(error).toBeInstanceOf(FormatError);
      expect((error as FormatError).line).toBe(4);
    }
  });

  it('rejects a POS that is not a number', () => {
    expect(() => parseVcf('chr1\tx\t.\tA\tG\t.\t.\t.')).toThrow(/Line 1: POS "x" is not a whole number/);
  });

  it('handles CRLF and blank lines', () => {
    const { records } = parseVcf('#CHROM\tPOS\tID\tREF\tALT\tQUAL\tFILTER\tINFO\r\n\r\nchr1\t5\t.\tA\tG\t.\t.\t.\r\n');
    expect(records).toHaveLength(1);
    expect(records[0].info).toEqual({});
  });

  it('keeps INFO fields that are not declared in the header', () => {
    const { records } = parseVcf('chr1\t5\t.\tA\tG\t.\t.\tFLAGGED;SCORE=3');
    expect(records[0].info).toEqual({ FLAGGED: true, SCORE: '3' });
  });

  it('reads an empty ALT as no alleles', () => {
    expect(parseVcf('chr1\t5\t.\tA\t.\t.\t.\t.').records[0].alt).toEqual([]);
  });

  it('parses a header-only file', () => {
    expect(parseVcf('##fileformat=VCFv4.2\n#CHROM\tPOS\tID\tREF\tALT\tQUAL\tFILTER\tINFO\n').records).toEqual([]);
  });
});
