import { describe, expect, it } from 'vitest';
import translations from '../fixtures/translate.json';
import tables from '../fixtures/tables.json';
import { GENETIC_CODES } from '../../src/core/tables/codons';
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
