export interface GcWindow {
  /** 1-based, inclusive. */
  start: number;
  end: number;
  /** G, C and S over A, C, G, T, S and W, leaving out other ambiguity codes (Biopython gc_fraction's default). */
  gc: number;
  /** (G − C) / (G + C); null when the window has no G or C. */
  skew: number | null;
  /** CpG observed/expected, CpG × length / (C × G) (Gardiner-Garden & Frommer 1987); null when C or G is absent. */
  cpgRatio: number | null;
  /** At least 200 bases, GC above 50% and CpG o/e above 0.6. */
  islandLike: boolean;
}

export interface GcRegion {
  start: number;
  end: number;
}

export const ISLAND_MIN_LENGTH = 200;
const ISLAND_MIN_GC = 0.5;
const ISLAND_MIN_RATIO = 0.6;

/** Windows of `size` bases starting every `step` bases; bases after the last full window are in no window. */
export function gcWindows(sequence: string, size: number, step: number): GcWindow[] {
  const dna = sequence.toUpperCase().replaceAll('U', 'T');
  const windows: GcWindow[] = [];
  let g = 0;
  let c = 0;
  let strong = 0;
  let weak = 0;
  let cpg = 0;
  const isCpg = (i: number) => dna[i] === 'C' && dna[i + 1] === 'G';
  const count = (base: string, by: number) => {
    if (base === 'G') g += by;
    else if (base === 'C') c += by;
    else if (base === 'S') strong += by;
    else if (base === 'A' || base === 'T' || base === 'W') weak += by;
  };

  // Bases in [low, high) are counted, and the CpG pairs that lie wholly inside it.
  let low = 0;
  let high = 0;
  for (let start = 0; start + size <= dna.length; start += step) {
    const end = start + size;
    if (start >= high) {
      g = c = strong = weak = cpg = 0;
      low = high = start;
    }
    for (; high < end; high++) {
      count(dna[high], 1);
      if (high > low && isCpg(high - 1)) cpg++;
    }
    for (; low < start; low++) {
      count(dna[low], -1);
      if (low + 1 < high && isCpg(low)) cpg--;
    }
    const gcBases = g + c + strong;
    const known = gcBases + weak;
    const gc = known === 0 ? 0 : gcBases / known;
    const cpgRatio = c * g === 0 ? null : (cpg * size) / (c * g);
    windows.push({
      start: start + 1,
      end,
      gc,
      skew: g + c === 0 ? null : (g - c) / (g + c),
      cpgRatio,
      islandLike: size >= ISLAND_MIN_LENGTH && gc > ISLAND_MIN_GC && cpgRatio !== null && cpgRatio > ISLAND_MIN_RATIO,
    });
  }
  return windows;
}

/** Island-like windows merged into regions where they overlap or touch. */
export function mergeIslands(windows: readonly GcWindow[]): GcRegion[] {
  const regions: GcRegion[] = [];
  for (const { start, end, islandLike } of windows) {
    if (!islandLike) continue;
    const last = regions.at(-1);
    if (last && start <= last.end + 1) last.end = Math.max(last.end, end);
    else regions.push({ start, end });
  }
  return regions;
}
