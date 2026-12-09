import { describe, expect, it } from 'vitest';
import translations from '../fixtures/translate.json';
import tables from '../fixtures/tables.json';
import aminoAcidCodes from '../fixtures/amino_acid_codes.json';
import { AMINO_ACIDS } from '../../src/core/tables/aminoAcids';
import geneticCodes from '../fixtures/genetic_codes.json';
import { GENETIC_CODES, type GeneticCodeKey } from '../../src/core/tables/codons';
import { translate } from '../../src/core/translate/translate';

describe('translate matches Biopython', () => {
  it.each(translations)('$seq', ({ seq, standard, standard_to_stop, mito, mito_to_stop }) => {
    expect(translate(seq)).toBe(standard);
    expect(translate(seq, { toStop: true })).toBe(standard_to_stop);
    expect(translate(seq, { code: 'vertebrateMito' })).toBe(mito);
    expect(translate(seq, { code: 'vertebrateMito', toStop: true })).toBe(mito_to_stop);
  });

  it('translates RNA', () => {
    expect(translate('AUGGCC')).toBe('MA');
  });

  it('ignores trailing bases that do not make a codon', () => {
    expect(translate('ATGGC')).toBe('M');
  });

  it('returns X for codons with ambiguity codes', () => {
    expect(translate('ATGNNN')).toBe('MX');
  });
});

describe('genetic code tables match Biopython', () => {
  it.each([
    ['standard', '1'],
    ['vertebrateMito', '2'],
  ] as const)('%s', (key, id) => {
    const reference = tables[id];
    const code = GENETIC_CODES[key];
    expect(code.id).toBe(Number(id));
    expect(code.name).toBe(reference.name);
    expect([...code.starts].sort()).toEqual(reference.starts);

    const forward: Record<string, string> = {};
    const stops: string[] = [];
    for (const [codon, aminoAcid] of Object.entries(code.codons)) {
      if (aminoAcid === '*') stops.push(codon);
      else forward[codon] = aminoAcid;
    }
    expect(forward).toEqual(reference.forward);
    expect(stops.sort()).toEqual(reference.stops);
  });
});

describe('every NCBI genetic code matches Biopython', () => {
  const keys = Object.keys(geneticCodes.tables) as GeneticCodeKey[];

  it('offers exactly the generated tables, in table-number order, keeping the original keys', () => {
    expect(Object.keys(GENETIC_CODES)).toEqual(keys);
    expect(keys.map((key) => GENETIC_CODES[key].id)).toEqual([1, 2, 3, 4, 5, 6, 9, 10, 11, 12, 13, 14, 16, 21, 22, 23, 24, 25, 26]);
    expect(GENETIC_CODES.standard.id).toBe(1);
    expect(GENETIC_CODES.vertebrateMito.id).toBe(2);
  });

  it.each(keys)('%s: all 64 codons translate as Seq.translate does, with the same start codons', (key) => {
    const reference = geneticCodes.tables[key];
    const code = GENETIC_CODES[key];
    expect(code.id).toBe(reference.id);
    expect(reference.names).toContain(code.name.split(/, | and /)[0]);
    expect(translate(reference.codons.join(''), { code: key })).toBe(reference.translation);
    expect(Object.keys(code.codons).sort()).toEqual([...reference.codons].sort());
    expect([...code.starts].sort()).toEqual(reference.starts);
  });

  it('gives every amino acid in every code a name', () => {
    const named = new Set(AMINO_ACIDS.map(({ letter }) => letter));
    for (const code of Object.values(GENETIC_CODES)) {
      expect(Object.values(code.codons).filter((aa) => aa !== '*' && !named.has(aa))).toEqual([]);
    }
  });
});

describe('amino acid table matches Biopython three-letter codes', () => {
  it('has the same letters and codes', () => {
    expect(Object.fromEntries(AMINO_ACIDS.map(({ letter, three }) => [letter, three]))).toEqual(
      Object.fromEntries(Object.entries(aminoAcidCodes).sort(([a], [b]) => a.localeCompare(b))),
    );
  });

  it('gives every amino acid a name and covers all amino acids in the standard code', () => {
    expect(AMINO_ACIDS.every(({ name }) => name.length > 2)).toBe(true);
    const encoded = new Set(Object.values(GENETIC_CODES.standard.codons).filter((aa) => aa !== '*'));
    expect(new Set(AMINO_ACIDS.map(({ letter }) => letter))).toEqual(encoded);
  });
});
