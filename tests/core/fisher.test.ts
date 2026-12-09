import { describe, expect, it } from 'vitest';
import { fisherExact } from '../../src/core/stats/fisher';

// Expected values from scipy.stats.fisher_exact(table, alternative='two-sided'), SciPy 1.18.1.
const SCIPY: [number[], number][] = [
  [[8, 2, 1, 5], 0.034965034965034975],
  [[0, 10, 10, 0], 1.082508822446903e-5],
  [[18, 82, 46, 54], 3.4969948615604386e-5],
  [[540, 2300, 1250, 1462], 5.188080983019473e-105],
  [[3, 27, 6, 24], 0.4716445589655157],
  [[1, 1, 1, 1], 1],
  [[0, 0, 5, 5], 1],
  [[12, 2988, 30, 2970], 0.007703642597941283],
  [[50, 50, 52, 48], 0.8875621593770221],
];

describe('Fisher’s exact test', () => {
  it.each(SCIPY)('matches SciPy for %j', (table, expected) => {
    const [a, b, c, d] = table;
    expect(fisherExact(a, b, c, d) / expected).toBeCloseTo(1, 9);
  });

  it('refuses counts that are not whole and non-negative', () => {
    expect(() => fisherExact(1.5, 2, 3, 4)).toThrow(/whole, non-negative/);
    expect(() => fisherExact(-1, 2, 3, 4)).toThrow(/whole, non-negative/);
  });
});
