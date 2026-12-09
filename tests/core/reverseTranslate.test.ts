import { describe, expect, it } from 'vitest';
import { GENETIC_CODES, type GeneticCodeKey } from '../../src/core/tables/codons';
import { backTranslationTable, degenerateCodon, expandCodon, reverseTranslate } from '../../src/core/translate/reverseTranslate';
import { translate } from '../../src/core/translate/translate';

const CODES = Object.keys(GENETIC_CODES) as GeneticCodeKey[];

describe('degenerate codons', () => {
  it('combines codons position by position into IUPAC letters, and expands back', () => {
    expect(degenerateCodon(['GCT', 'GCC', 'GCA', 'GCG'])).toBe('GCN');
    expect(degenerateCodon(['TTA', 'TTG', 'CTT', 'CTC', 'CTA', 'CTG'])).toBe('YTN');
    expect(expandCodon('TAY').sort()).toEqual(['TAC', 'TAT']);
    expect(expandCodon('NNN')).toHaveLength(64);
  });

  it('gives the expected standard-code patterns', () => {
    const table = backTranslationTable('standard');
    const patterns = Object.fromEntries([...table].map(([letter, entry]) => [letter, entry.pattern]));
    expect(patterns).toEqual({
      A: 'GCN', C: 'TGY', D: 'GAY', E: 'GAR', F: 'TTY', G: 'GGN', H: 'CAY', I: 'ATH', K: 'AAR', L: 'YTN', M: 'ATG',
      N: 'AAY', P: 'CCN', Q: 'CAR', R: 'MGN', S: 'WSN', T: 'ACN', V: 'GTN', W: 'TGG', Y: 'TAY', '*': 'TRR',
      B: 'RAY', Z: 'SAR', J: 'HTN', X: 'NNN',
    });
  });

  for (const code of CODES) {
    it(`${code}: every pattern covers all of its codons, adds no base it does not need, and reports what else it encodes`, () => {
      const { codons } = GENETIC_CODES[code];
      for (const [letter, entry] of backTranslationTable(code)) {
        if (letter === 'X') continue;
        const members = { B: 'DN', Z: 'EQ', J: 'IL' }[letter] ?? letter;
        const own = Object.keys(codons).filter((codon) => members.includes(codons[codon]));
        const expanded = new Set(expandCodon(entry.pattern));
        for (const codon of own) expect(expanded.has(codon), `${letter} ${codon}`).toBe(true);
        for (let position = 0; position < 3; position++) {
          expect(new Set(expandCodon(entry.pattern).map((c) => c[position]))).toEqual(new Set(own.map((c) => c[position])));
        }
        const extra = [...new Set([...expanded].map((codon) => codons[codon]))].filter((amino) => !members.includes(amino)).sort();
        expect(entry.alsoMatches).toEqual(extra);
      }
    });
  }

  it('is exact for all but leucine, arginine, serine and stop in the standard code', () => {
    const inexact = [...backTranslationTable('standard')].filter(([letter, entry]) => entry.alsoMatches.length > 0 && !'BZJ'.includes(letter)).map(([letter]) => letter).sort();
    expect(inexact).toEqual(['*', 'L', 'R', 'S']);
    expect(backTranslationTable('standard').get('L')!.alsoMatches).toEqual(['F']);
  });
});

describe('back-translating a protein', () => {
  it('joins one pattern per residue and lists the inexact positions', () => {
    const result = reverseTranslate('MLW*');
    expect(result.sequence).toBe('ATGYTNTGGTRR');
    expect(result.inexact).toEqual([
      { position: 2, aminoAcid: 'L', pattern: 'YTN', alsoMatches: ['F'] },
      { position: 4, aminoAcid: '*', pattern: 'TRR', alsoMatches: ['W'] },
    ]);
  });

  it('round-trips: any codon picked from the patterns translates back to the protein', () => {
    // Only residues with an exact pattern in the code (in the standard code: all but L, R, S and stop).
    for (const code of CODES) {
      const table = backTranslationTable(code);
      const protein = [...'MACDEFGHIKNPQTVWY'].filter((letter) => table.get(letter)?.alsoMatches.length === 0).join('');
      if (code === 'standard') expect(protein).toBe('MACDEFGHIKNPQTVWY');
      const { sequence } = reverseTranslate(protein, code);
      for (let trial = 0; trial < 20; trial++) {
        let dna = '';
        for (let i = 0; i < sequence.length; i += 3) {
          const choices = expandCodon(sequence.slice(i, i + 3));
          dna += choices[(trial * 7 + i) % choices.length];
        }
        expect(translate(dna, { code }), `${code} trial ${trial}`).toBe(protein);
      }
    }
  });

  it('uses the chosen genetic code', () => {
    // In the vertebrate mitochondrial code, AGA and AGG are stops and TGA is tryptophan.
    expect(reverseTranslate('W', 'vertebrateMito').sequence).toBe('TGR');
    expect(reverseTranslate('R', 'vertebrateMito').sequence).toBe('CGN');
  });

  it('refuses letters it cannot back-translate, explaining U and O', () => {
    expect(() => reverseTranslate('MQ1')).toThrow(/Cannot back-translate 1/);
    expect(() => reverseTranslate('MU')).toThrow(/Selenocysteine/);
  });
});
