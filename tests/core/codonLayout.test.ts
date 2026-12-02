import { describe, expect, it } from 'vitest';
import tables from '../fixtures/tables.json';
import { codonColumns } from '../../src/core/tables/codonLayout';
import { GENETIC_CODES } from '../../src/core/tables/codons';

describe('codon columns', () => {
  const rna = codonColumns(GENETIC_CODES.standard, 'rna');

  it('has four columns, one per first base, of sixteen codons', () => {
    expect(rna.map((column) => column.first)).toEqual(['U', 'C', 'A', 'G']);
    expect(rna.every((column) => column.rows.length === 16)).toBe(true);
  });

  it('lists codons in second then third base order, as the Rosalind RNA codon table does', () => {
    expect(rna.map((column) => column.rows.slice(0, 5).map((row) => `${row.codon} ${row.letter}`))).toEqual([
      ['UUU F', 'UUC F', 'UUA L', 'UUG L', 'UCU S'],
      ['CUU L', 'CUC L', 'CUA L', 'CUG L', 'CCU P'],
      ['AUU I', 'AUC I', 'AUA I', 'AUG M', 'ACU T'],
      ['GUU V', 'GUC V', 'GUA V', 'GUG V', 'GCU A'],
    ]);
    expect(rna[3].rows[15]).toEqual({ codon: 'GGG', letter: 'G' });
  });

  it('covers all 64 codons exactly once, with the stop codons marked', () => {
    const rows = rna.flatMap((column) => column.rows);
    expect(new Set(rows.map((row) => row.codon)).size).toBe(64);
    expect(rows.filter((row) => row.letter === '*').map((row) => row.codon).sort()).toEqual(['UAA', 'UAG', 'UGA']);
  });

  it('writes T instead of U for DNA', () => {
    const dna = codonColumns(GENETIC_CODES.standard, 'dna');
    expect(dna[0].first).toBe('T');
    expect(dna[0].rows[0].codon).toBe('TTT');
    expect(dna.flatMap((c) => c.rows).some((row) => row.codon.includes('U'))).toBe(false);
  });

  it('follows the selected genetic code and matches the Biopython table', () => {
    const mito = codonColumns(GENETIC_CODES.vertebrateMito, 'dna').flatMap((column) => column.rows);
    const byCodon = Object.fromEntries(mito.map((row) => [row.codon, row.letter]));
    expect(byCodon.ATA).toBe('M');
    expect(byCodon.TGA).toBe('W');
    expect(Object.entries(byCodon).filter(([, letter]) => letter !== '*')).toEqual(
      expect.arrayContaining(Object.entries(tables['2'].forward)),
    );
    expect(mito.filter((row) => row.letter === '*').map((row) => row.codon).sort()).toEqual(tables['2'].stops);
  });
});
