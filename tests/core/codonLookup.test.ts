import { describe, expect, it } from 'vitest';
import tables from '../fixtures/tables.json';
import { AMINO_ROWS, filterAminoAcids, lookupCodon, type Code } from '../../src/core/tables/codonLookup';
import { GENETIC_CODES } from '../../src/core/tables/codons';

const standard = GENETIC_CODES.standard;
const mito = GENETIC_CODES.vertebrateMito;
const names = (query: string, code: Code = standard) => filterAminoAcids(code, query).rows.map((row) => row.name);

describe('codon lookup', () => {
  it('finds every codon of the Biopython tables with the same amino acid', () => {
    for (const [codon, letter] of Object.entries(tables['1'].forward)) {
      expect(lookupCodon(standard, codon)).toMatchObject({ status: 'found', codon, letter });
    }
    for (const codon of tables['1'].stops) expect(lookupCodon(standard, codon)).toMatchObject({ status: 'found', letter: '*' });
  });

  it('accepts RNA or DNA letters in any case, and mixed', () => {
    expect(lookupCodon(standard, 'aug')).toMatchObject({ status: 'found', codon: 'ATG', letter: 'M', isStart: true });
    expect(lookupCodon(standard, ' AUG ')).toMatchObject({ codon: 'ATG' });
    expect(lookupCodon(standard, 'aUt')).toMatchObject({ codon: 'ATT' });
  });

  it('follows the selected genetic code', () => {
    expect(lookupCodon(standard, 'AUA')).toMatchObject({ letter: 'I', isStart: false });
    expect(lookupCodon(mito, 'AUA')).toMatchObject({ letter: 'M', isStart: true });
    expect(lookupCodon(standard, 'UGA')).toMatchObject({ letter: '*' });
    expect(lookupCodon(mito, 'UGA')).toMatchObject({ letter: 'W' });
  });

  it('lists the codons that start with one or two letters', () => {
    expect(lookupCodon(standard, 'A')).toMatchObject({ status: 'prefix', prefix: 'A' });
    const two = lookupCodon(standard, 'au');
    expect(two).toEqual({ status: 'prefix', prefix: 'AT', codons: ['ATT', 'ATC', 'ATA', 'ATG'] });
  });

  it('reports empty and invalid input', () => {
    expect(lookupCodon(standard, '')).toEqual({ status: 'empty' });
    expect(lookupCodon(standard, '   ')).toEqual({ status: 'empty' });
    expect(lookupCodon(standard, 'AUGC')).toEqual({ status: 'invalid' });
    expect(lookupCodon(standard, 'AXG')).toEqual({ status: 'invalid' });
    expect(lookupCodon(standard, 'ala')).toEqual({ status: 'invalid' });
  });
});

describe('amino acid filter', () => {
  it('shows everything when the box is empty', () => {
    expect(filterAminoAcids(standard, '')).toEqual({ rows: AMINO_ROWS, codon: null });
    expect(AMINO_ROWS).toHaveLength(21);
  });

  it('matches a one-letter code exactly', () => {
    expect(names('L')).toEqual(['Leucine']);
    expect(names('m')).toEqual(['Methionine']);
    expect(names('*')).toEqual(['Stop (termination)']);
  });

  it('matches a three-letter code or the start of one', () => {
    expect(names('Leu')).toEqual(['Leucine']);
    expect(names('ala')).toEqual(['Alanine']);
    expect(names('gl')).toEqual(['Glutamine', 'Glutamic acid', 'Glycine']);
  });

  it('does not let a three-letter code match inside another name', () => {
    expect(names('Leu')).not.toContain('Isoleucine');
    expect(names('ile')).toEqual(['Isoleucine']);
  });

  it('matches the start of a name or of a word in it', () => {
    expect(names('acid')).toEqual(['Aspartic acid', 'Glutamic acid']);
    expect(names('Phenyl')).toEqual(['Phenylalanine']);
    expect(names('stop')).toEqual(['Stop (termination)']);
  });

  it('turns a codon into the amino acid it encodes, under the chosen genetic code', () => {
    expect(filterAminoAcids(standard, 'AUG')).toMatchObject({ codon: 'ATG', rows: [{ letter: 'M' }] });
    expect(filterAminoAcids(standard, 'uaa')).toMatchObject({ codon: 'TAA', rows: [{ letter: '*' }] });
    expect(names('AUA', standard)).toEqual(['Isoleucine']);
    expect(names('AUA', mito)).toEqual(['Methionine']);
  });

  it('returns nothing for text that matches no amino acid', () => {
    expect(names('zzz')).toEqual([]);
    expect(names('u')).toEqual([]);
  });
});
