import { describe, expect, it } from 'vitest';
import genbankFixtures from '../fixtures/genbank.json';
import { extractFeature, parseGenBank } from '../../src/core/parse/genbank';
import { translate } from '../../src/core/translate/translate';

const cases = genbankFixtures.map((fixture, i) => ({ ...fixture, name: `file ${i + 1} (${fixture.records.length} records)` }));

describe('GenBank parser matches Biopython SeqIO', () => {
  it.each(cases)('$name', ({ text, records }) => {
    const parsed = parseGenBank(text);
    expect(parsed).toHaveLength(records.length);

    parsed.forEach((record, i) => {
      const expected = records[i];
      expect(record.id).toBe(expected.id);
      expect(record.locus).toBe(expected.name);
      expect(record.description).toBe(expected.description);
      expect(record.sequence).toBe(expected.sequence);
      expect(record.features).toHaveLength(expected.features.length);

      record.features.forEach((feature, k) => {
        const reference = expected.features[k];
        expect(feature.type).toBe(reference.type);
        expect(feature.strand).toBe(reference.strand);
        expect([...feature.parts].sort((a, b) => a.start - b.start)).toEqual(reference.parts);
        expect(feature.qualifiers).toEqual(reference.qualifiers);
        expect(extractFeature(record, feature)).toBe(reference.extracted);
      });
    });
  });
});

describe('translations agree with the sequence', () => {
  it.each(cases)('$name', ({ text }) => {
    for (const record of parseGenBank(text)) {
      for (const feature of record.features.filter((f) => f.type === 'CDS')) {
        const nucleotides = extractFeature(record, feature);
        expect(translate(nucleotides)).toBe(feature.qualifiers.translation[0]);
      }
    }
  });
});

describe('GenBank edge cases', () => {
  const minimal = (features: string) =>
    ['LOCUS       X                 12 bp    DNA     linear   UNK 01-JAN-2024', 'DEFINITION  A test.', 'ACCESSION   X1', 'VERSION     X1.2', 'FEATURES             Location/Qualifiers', features, 'ORIGIN', '        1 acgtacgtac gt', '//'].join('\n');

  it('prefers the version over the accession and removes the final period', () => {
    const [record] = parseGenBank(minimal('     gene            1..12'));
    expect(record).toMatchObject({ id: 'X1.2', accession: 'X1', locus: 'X', description: 'A test', sequence: 'ACGTACGTACGT' });
  });

  it('reads a single-base location and flag qualifiers', () => {
    const [record] = parseGenBank(minimal('     misc_feature    5\n                     /pseudo\n                     /codon_start=1'));
    const [feature] = record.features;
    expect(feature.parts).toEqual([{ start: 5, end: 5, strand: 1, partialStart: false, partialEnd: false }]);
    expect(feature.qualifiers).toEqual({ pseudo: [''], codon_start: ['1'] });
  });

  it('joins a location wrapped over several lines', () => {
    const [record] = parseGenBank(minimal('     CDS             join(1..3,\n                     6..9)'));
    expect(record.features[0].parts.map((p) => [p.start, p.end])).toEqual([[1, 3], [6, 9]]);
  });

  it('keeps unreadable locations as text without failing', () => {
    const [record] = parseGenBank(minimal('     gene            join(1..3,bond(4))'));
    expect(record.features[0]).toMatchObject({ location: 'join(1..3,bond(4))', parts: [], strand: 0 });
  });

  it('unescapes doubled quotes', () => {
    const [record] = parseGenBank(minimal('     gene            1..3\n                     /note="a ""quoted"" word"'));
    expect(record.features[0].qualifiers.note).toEqual(['a "quoted" word']);
  });

  it('handles several records and ignores text without a LOCUS line', () => {
    const one = minimal('     gene            1..3');
    expect(parseGenBank(`junk\n//\n${one}\n${one}`)).toHaveLength(2);
    expect(parseGenBank('')).toEqual([]);
  });

  it('copes with CRLF line endings', () => {
    expect(parseGenBank(minimal('     gene            1..3').replaceAll('\n', '\r\n'))[0].features[0].parts).toHaveLength(1);
  });
});
