import { describe, expect, it } from 'vitest';
import { getTool } from '../../src/tools/registry';
import { TOOL_INFOS } from '../../src/tools/catalog';
import { MAX_STEPS, compatibleTools, decodeSteps, encodeSteps } from '../../src/workflows/custom';
import { checkSteps, runRecipe, type Step } from '../../src/workflows/runner';

describe('custom workflows', () => {
  it('offers every tool first, then only tools that take what the chain gives', () => {
    expect(compatibleTools()).toHaveLength(TOOL_INFOS.length);
    const ids = (steps: string[]) => compatibleTools(steps.map((toolId) => ({ toolId }))).map((tool) => tool.id);
    const afterTranslate = ids(['translate']);
    expect(afterTranslate).toContain('protein-mass');
    expect(afterTranslate).toContain('reverse-translate');
    expect(afterTranslate).not.toContain('reverse-complement');
    // Clean Sequence gives a sequence: no VCF, tree, genotype-count or GenBank tools after it.
    const afterClean = ids(['clean-sequence']);
    for (const wrong of ['vcf-viewer', 'newick-info', 'hardy-weinberg', 'genbank-convert']) expect(afterClean).not.toContain(wrong);
    expect(afterClean).toContain('translate');
    // …and after Reverse Complement it carries the DNA kind through, so protein-only tools are not offered.
    expect(ids(['reverse-complement', 'clean-sequence'])).not.toContain('protein-mass');
    // A report ends a workflow.
    expect(ids(['sequence-info'])).toEqual([]);
    // Every offered next tool passes the runner's own check.
    for (const first of TOOL_INFOS) for (const next of compatibleTools([{ toolId: first.id }])) expect(() => checkSteps([{ toolId: first.id }, { toolId: next.id }])).not.toThrow();
  });

  it('round-trips through a link, keeping only changed options', () => {
    const steps: Step[] = [
      { toolId: 'clean-sequence' },
      { toolId: 'find-motif', options: { pattern: 'GAATTC', mismatches: 0, bothStrands: true } },
      { toolId: 'translate', options: { code: 'standard' } },
    ];
    const link = encodeSteps(steps);
    expect(link).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(decodeSteps(link)).toEqual([
      { toolId: 'clean-sequence' },
      { toolId: 'find-motif', options: { pattern: 'GAATTC', bothStrands: true } },
      { toolId: 'translate' },
    ]);
  });

  it('keeps non-ASCII text options intact', () => {
    const steps = [{ toolId: 'find-motif', options: { pattern: 'ÅTG' } }];
    expect(decodeSteps(encodeSteps(steps))).toEqual(steps);
  });

  it('drops options that do not fit the tool, and refuses damaged links or unknown tools', () => {
    const tampered = btoa(JSON.stringify([['translate', { code: 'klingon', toStop: 'yes', nonsense: 1 }], ['orf-finder', { minLength: -5 }]])).replace(/=+$/, '');
    expect(decodeSteps(tampered)).toEqual([{ toolId: 'translate' }, { toolId: 'orf-finder' }]);
    expect(() => decodeSteps('not-base64!!')).toThrow(/damaged/);
    expect(() => decodeSteps(btoa('{"a":1}'))).toThrow(/damaged/);
    expect(() => decodeSteps(btoa(JSON.stringify(['no-such-tool'])))).toThrow(/does not have \(no-such-tool\)/);
    expect(() => decodeSteps(btoa(JSON.stringify(Array(MAX_STEPS + 1).fill('translate'))))).toThrow(/damaged/);
  });

  it('runs a decoded workflow like a preset', () => {
    const steps = decodeSteps(encodeSteps([{ toolId: 'clean-sequence' }, { toolId: 'reverse-complement' }, { toolId: 'translate' }, { toolId: 'reverse-translate' }]));
    const results = runRecipe(steps, ' atg gcc\n tta ', getTool);
    expect(results.map((r) => r.output)).toEqual(['ATGGCCTTA', 'TAAGGCCAT', '*GH', '>sequence back-translated; inexact at *1\nTRRGGNCAY']);
  });
});
