import { describe, expect, it } from 'vitest';
import { getTool } from '../../src/tools/registry';
import { runTool } from '../../src/tools/types';

const run = (input: string, options = {}) => runTool(getTool('in-silico-pcr')!, input, options);

const template = 'GGGGGACGTTAGCATCGGATCCAGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGTTCAGCATGCAAGCTTACGGGGG';
const input = (forward: string, reverse: string, sequence = template) => `>tmpl\n${sequence}\n>fwd\n${forward}\n>rev\n${reverse}\n`;
const FORWARD = 'ACGTTAGCATCGGATCCA';
const REVERSE = 'GTAAGCTTGCATGCTGAA';

describe('in-silico-pcr tool', () => {
  it('reports the product with its size, position and sequence', () => {
    const output = run(input(FORWARD, REVERSE));
    expect(output).toContain('1 product:');
    expect(output).toMatch(/^1 +74 +6–79 +\+ +0 +0$/m);
    expect(output).toContain(`>product_1 74bp 6-79 strand=+\n${FORWARD}`);
    expect(output).toContain('Forward: + 6–23 (0 mismatches)');
    expect(output).toContain('Reverse: - 62–79 (0 mismatches)');
  });

  it('marks products that cross the origin of a circular template', () => {
    const rotated = template.slice(40) + template.slice(0, 40);
    expect(run(input(FORWARD, REVERSE, rotated))).toContain('No products.');
    expect(run(input(FORWARD, REVERSE, rotated), { circular: true })).toContain('50–39 (crosses origin)');
  });

  it('flags complementary 3′ ends, and passes a pair without them', () => {
    const dimer = run(input('AGTCCTAGGCTTACAGAATTC', 'TCCAGTTGACGTAAGAATTC'));
    expect(dimer).toMatch(/Check +Forward with reverse, complementary run at a 3′ end under 4: 6 bp \(GAATTC at the forward 3′ end\)/);
    const clean = run(input(FORWARD, REVERSE));
    expect(clean).toMatch(/OK +Forward with reverse, complementary run at a 3′ end/);
    expect(clean).toContain('not thermodynamic ΔG');
  });

  it('flags a Tm difference above 5 °C and skips Tm for ambiguous primers', () => {
    expect(run(input('GCGCGGCCGCGCGGCCGC', 'ATATTAATATATTTAATA'))).toMatch(/Check +Tm difference 5 °C or less/);
    expect(run(input('ACGTTAGCATCGGATCMA', REVERSE))).toContain('Tm not calculated (ambiguity codes)');
  });

  it('needs exactly three records', () => {
    expect(() => run(template)).toThrow(/three FASTA records .* \(found 0\)/);
    expect(() => run(`>a\n${template}\n>b\n${FORWARD}\n`)).toThrow(/found 2/);
  });

  it('refuses fractional mismatch counts', () => {
    expect(() => run(input(FORWARD, REVERSE), { maxMismatches: 1.5 })).toThrow(/whole number/);
  });
});
