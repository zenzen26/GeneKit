import { describe, expect, it } from 'vitest';
import { EXAMPLES } from '../../src/tools/examples';
import { TOOLS } from '../../src/tools/registry';
import { runTool } from '../../src/tools/types';

describe('tool examples', () => {
  it('exist for every tool', () => {
    expect(TOOLS.filter((tool) => !EXAMPLES[tool.id]).map((tool) => tool.id)).toEqual([]);
    expect(Object.keys(EXAMPLES).filter((id) => !TOOLS.some((tool) => tool.id === id))).toEqual([]);
  });

  it.each(TOOLS.map((tool) => [tool.id, tool] as const))('%s: the example runs and gives output', (id, tool) => {
    const example = EXAMPLES[id];
    expect(example, id).toBeDefined();
    expect(runTool(tool, example.input, example.options).trim().length).toBeGreaterThan(0);
  });
});

describe('the shared example gene', () => {
  it('is a complete reading frame, so Translate → Protein Mass works as a chain', () => {
    expect(runTool(TOOLS.find((t) => t.id === 'translate')!, EXAMPLES.translate.input)).toBe('>gene1 made-up example\nMAIVMGRWKGARGSNEF*');
    expect(() => runTool(TOOLS.find((t) => t.id === 'protein-mass')!, '>gene1\nMAIVMGRWKGARGSNEF*')).not.toThrow();
  });
});

describe('the in-silico PCR example', () => {
  it('gives the one 94 bp M13 product', () => {
    expect(runTool(TOOLS.find((t) => t.id === 'in-silico-pcr')!, EXAMPLES['in-silico-pcr'].input)).toMatch(/^1 product:\n.*\n1\s+94\s+6–99/m);
  });
});
