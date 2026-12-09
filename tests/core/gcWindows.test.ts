import { describe, expect, it } from 'vitest';
import fixture from '../fixtures/gc_window.json';
import { gcWindows, mergeIslands } from '../../src/core/sequence/gcWindows';

const close = (actual: number | null, expected: number | null) => {
  if (expected === null) expect(actual).toBeNull();
  else expect(actual).toBeCloseTo(expected, 12);
};

describe('sliding-window GC matches the Python reference (GC: Biopython gc_fraction, skew: GC_skew)', () => {
  it.each(fixture.cases.map((c, i) => [i, c] as const))('case %i', (_, reference) => {
    const windows = gcWindows(reference.seq, reference.size, reference.step);
    expect(windows.map(({ start, end, islandLike }) => ({ start, end, islandLike }))).toEqual(
      reference.windows.map(({ start, end, islandLike }) => ({ start, end, islandLike })),
    );
    windows.forEach((w, i) => {
      const expected = reference.windows[i];
      close(w.gc, expected.gc);
      close(w.skew, expected.skew);
      close(w.cpgRatio, expected.cpgRatio);
      if (reference.biopythonSkew) close(w.skew ?? 0, reference.biopythonSkew[i]);
    });
    expect(mergeIslands(windows)).toEqual(reference.islands);
  });

  it('covers islands, steps longer than the window, and undefined skew and o/e', () => {
    expect(fixture.cases.some((c) => c.islands.length > 0)).toBe(true);
    expect(fixture.cases.some((c) => c.step > c.size)).toBe(true);
    expect(fixture.cases.some((c) => c.windows.some((w) => w.skew === null))).toBe(true);
  });
});

describe('sliding-window GC', () => {
  it('reads RNA and lowercase, and gives no window for a sequence shorter than the window', () => {
    expect(gcWindows('gcgcau', 6, 1)[0]).toMatchObject({ start: 1, end: 6, gc: 4 / 6, skew: 0 });
    expect(gcWindows('ACGT', 5, 1)).toEqual([]);
  });

  it('merges island-like windows that overlap or touch', () => {
    const window = (start: number, end: number, islandLike: boolean) => ({ start, end, gc: 0, skew: 0, cpgRatio: 0, islandLike });
    expect(mergeIslands([window(1, 200, true), window(201, 400, true), window(401, 600, false), window(601, 800, true)])).toEqual([
      { start: 1, end: 400 },
      { start: 601, end: 800 },
    ]);
  });
});
