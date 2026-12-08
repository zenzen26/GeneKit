import { describe, expect, it } from 'vitest';
import { PRESETS } from '../../src/workflows/presets';
import { getTool } from '../../src/tools/registry';
import { RecipeError, checkSteps, runRecipe as runWith } from '../../src/workflows/runner';

const runRecipe = (steps: Parameters<typeof runWith>[0], input: string) => runWith(steps, input, getTool);

const preset = (id: string) => PRESETS.find((p) => p.id === id)!.steps;

describe('runRecipe', () => {
  it('chains clean → reverse-complement → translate', () => {
    const results = runRecipe(preset('clean-reverse-translate'), ' atg gcc\n tta ');
    expect(results.map((r) => r.output)).toEqual(['ATGGCCTTA', 'TAAGGCCAT', '*GH']);
  });

  it('chains the central dogma preset', () => {
    const results = runRecipe(preset('clean-transcribe-translate'), 'atggcctaa');
    expect(results.map((r) => r.output)).toEqual(['ATGGCCTAA', 'AUGGCCUAA', 'MA*']);
  });

  it('ends with a report', () => {
    const results = runRecipe(preset('clean-summarise'), 'atgc');
    expect(results.at(-1)!.output).toContain('Length: 4');
  });

  it('chains clean → ORFs → protein mass', () => {
    const dna = `CC${'ATG' + 'AAA'.repeat(34) + 'TAG'}CC`;
    const results = runRecipe(preset('clean-orfs-mass'), dna.toLowerCase());
    expect(results[1].output).toMatch(/^>sequence_orf1 \+3 3-110 35aa\nM/);
    expect(results[2].output).toMatch(/^# sequence_orf1\nLength: 35 aa\nAverage mass: [\d,]+\.\d{2} Da$/);
  });

  it('splices then translates the Rosalind sample to the expected protein', () => {
    const gene = 'ATGGTCTACATAGCTGACAAACAGCACGTAGCAATCGGTCGAATCTCGAGAGGCATATGGTCACATGATCGGTCGAGCGTGTTTCAAAGTTTGCGCCTAG';
    const results = runRecipe(preset('splice-translate'), `>g\n${gene}\n>i1\nATCGGTCGAA\n>i2\nATCGGTCGAGCGTGT`);
    expect(results.at(-1)!.output).toBe('>g spliced\nMVYIADKQHVASREAYGHMFKVCA*');
  });

  it('fails the ORF step with a helpful message when nothing is found', () => {
    expect(() => runRecipe(preset('clean-orfs-mass'), 'ACGTACGT')).toThrow(/No ORFs found/);
  });

  it.each(PRESETS)('preset "$name" is a valid recipe', ({ steps }) => {
    expect(() => checkSteps(steps)).not.toThrow();
  });
});

describe('recipe validation', () => {
  it('rejects a protein output feeding a nucleotide tool', () => {
    expect(() => checkSteps([{ toolId: 'translate' }, { toolId: 'reverse-complement' }])).toThrow(RecipeError);
  });

  it('rejects an unknown tool and reports its step', () => {
    try {
      checkSteps([{ toolId: 'clean-sequence' }, { toolId: 'nope' }]);
      expect.unreachable();
    } catch (error) {
      expect(error).toBeInstanceOf(RecipeError);
      expect((error as RecipeError).stepIndex).toBe(1);
    }
  });

  it('rejects an empty recipe', () => {
    expect(() => checkSteps([])).toThrow(/at least one step/);
  });

  it('reports which step failed at run time', () => {
    try {
      runRecipe([{ toolId: 'clean-sequence' }, { toolId: 'reverse-complement' }], 'ACGTU');
      expect.unreachable();
    } catch (error) {
      expect((error as RecipeError).stepIndex).toBe(1);
      expect((error as RecipeError).message).toMatch(/mixes T and U/);
    }
  });
});
