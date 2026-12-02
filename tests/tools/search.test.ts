import { describe, expect, it } from 'vitest';
import { ENTRIES, searchEntries } from '../../src/tools/search';
import { TOOLS } from '../../src/tools/registry';

const names = (query: string) => searchEntries(ENTRIES, query).map((entry) => entry.name);

describe('search entries', () => {
  it('lists every tool and page', () => {
    expect(ENTRIES).toHaveLength(TOOLS.length + 3);
    expect(new Set(ENTRIES.map((entry) => entry.href)).size).toBe(ENTRIES.length);
  });

  it('returns everything for an empty or blank query', () => {
    expect(searchEntries(ENTRIES, '')).toHaveLength(ENTRIES.length);
    expect(searchEntries(ENTRIES, '   ')).toHaveLength(ENTRIES.length);
  });

  it('matches names without regard to case', () => {
    expect(names('TRANSLATE')).toContain('Translate');
    expect(names('vcf')[0]).toBe('VCF Viewer');
  });

  it('puts names that start with the word first, then names that contain it', () => {
    const result = names('translat');
    expect(result[0]).toBe('Translate');
    expect(result.indexOf('Six-Frame Translation')).toBeGreaterThan(0);
  });

  it('matches a group name', () => {
    expect(names('primers')).toEqual(expect.arrayContaining(['Melting Temperature', 'Primer Check']));
    expect(names('motifs')).toEqual(expect.arrayContaining(['Find Motif', 'K-mer Counts']));
  });

  it('matches words in the description', () => {
    expect(names('magnesium')).toContain('Melting Temperature');
    expect(names('gzipped')).toContain('File Check');
  });

  it('needs every word to match', () => {
    expect(names('melting temperature')).toEqual(['Melting Temperature']);
    expect(names('melting zebra')).toEqual([]);
  });

  it('finds the pages as well as the tools', () => {
    expect(names('codon')).toEqual(expect.arrayContaining(['Codon or Amino Acid Lookup']));
    expect(names('amino')).toEqual(expect.arrayContaining(['Codon or Amino Acid Lookup']));
    expect(names('chain')).toEqual(expect.arrayContaining(['Workflows']));
  });

  it('returns nothing when no entry matches', () => {
    expect(names('qqqq')).toEqual([]);
  });
});
