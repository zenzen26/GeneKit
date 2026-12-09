import { hweTest, parseGenotypeCounts } from '../core/genetics/hweTest';
import { formatInteger } from '../lib/format';
import type { ToolRun } from './types';

const fixed = (value: number, digits: number) => value.toFixed(digits);
const pValue = (p: number) => (p >= 0.001 ? p.toFixed(4) : p.toExponential(2));

export const run: ToolRun = (input) => {
  const counts = parseGenotypeCounts(input);
  const result = hweTest(counts);
  const rows = (['AA', 'Aa', 'aa'] as const).map((g) => `${g.padEnd(8)}${String(counts[g]).padStart(10)}${fixed(result.expected[g], 2).padStart(12)}`);
  const lines = [
    `People: ${formatInteger(result.n)}`,
    `Allele frequencies: A (p) = ${fixed(result.p, 4)}, a (q) = ${fixed(result.q, 4)}`,
    '',
    `Genotype${'Observed'.padStart(10)}${'Expected'.padStart(12)}`,
    ...rows,
    '',
    `Heterozygosity: observed ${fixed(counts.Aa / result.n, 4)}, expected ${fixed(result.expected.Aa / result.n, 4)}`,
  ];
  if (result.chiSquare) {
    lines.push(`Chi-square test (1 df): chi-square = ${fixed(result.chiSquare.statistic, 4)}, p = ${pValue(result.chiSquare.p)}`);
    if (Object.values(result.expected).some((e) => e < 5)) {
      lines.push('  Some expected counts are below 5, so the chi-square p-value is unreliable. Use the exact test.');
    }
  } else {
    lines.push('Chi-square test: not possible, because only one allele is present.');
  }
  lines.push(`Exact test (Wigginton et al. 2005): p = ${pValue(result.exactP)}`);
  lines.push('');
  if (result.exactP < 0.05) {
    const direction = counts.Aa < result.expected.Aa ? 'fewer' : 'more';
    lines.push(`The counts depart from Hardy-Weinberg equilibrium (exact p < 0.05), with ${direction} heterozygotes than expected.`);
  } else {
    lines.push('No significant departure from Hardy-Weinberg equilibrium (exact p ≥ 0.05).');
  }
  return lines.join('\n');
};
