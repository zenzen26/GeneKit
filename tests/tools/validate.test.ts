import { describe, expect, it } from 'vitest';
import { nucleotideProblem } from '../../src/core/sequence/validate';
import { TOOLS, getTool } from '../../src/tools/registry';
import { runTool } from '../../src/tools/types';

describe('refusing input that is not DNA or RNA', () => {
  it('accepts nucleotide codes, headers, numbering, whitespace, gaps and lowercase', () => {
    expect(nucleotideProblem('>seq PROTEIN-LIKE HEADER EFIL\nACGT RYKM\n  61 acgtn-..u\n; comment QQQ\n')).toBeNull();
  });

  it('names the letters that are not nucleotides and suggests a protein tool', () => {
    expect(nucleotideProblem('MKWVTFISLLFLFSSAYS')).toMatch(/contains F, I, L, (.*)are not nucleotide codes\. It may be a protein/);
    expect(nucleotideProblem('ATG#')).toMatch(/contains #, which is not a nucleotide code\.$/);
  });

  it('stops every DNA/RNA tool from reading a protein as ambiguity codes (the reviewers’ examples)', () => {
    expect(() => runTool(getTool('reverse-complement')!, 'MKWVTFISLLFLFSSAYS')).toThrow(/needs DNA or RNA/);
    expect(() => runTool(getTool('translate')!, 'ATGXXJJ hello')).toThrow(/needs DNA or RNA/);
    for (const tool of TOOLS.filter((t) => t.input === 'nucleotide')) {
      expect(() => runTool(tool, '>p\nMKWVTFISLLFLFSSAYS\n', { pattern: 'ATG' }), tool.id).toThrow(/needs DNA or RNA/);
    }
  });
});
