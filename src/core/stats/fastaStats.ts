import { n50, sortedHistogram } from './lengths';

export interface FastaStats {
  sequences: number;
  totalLength: number;
  minLength: number;
  maxLength: number;
  meanLength: number;
  n50: number;
  kind: 'nucleotide' | 'protein' | 'empty';
  gcFraction: number | null;
  nBases: number;
  lengthHistogram: [number, number][];
}

const SPACE = 32;
const LOWER = 32;

export function createFastaStats() {
  const lengths = new Map<number, number>();
  const codes = new Uint32Array(128);
  let sequences = 0;
  let current = 0;
  let inRecord = false;

  function finishRecord() {
    if (!inRecord) return;
    lengths.set(current, (lengths.get(current) ?? 0) + 1);
    sequences++;
    current = 0;
  }

  return {
    pushLine(line: string): void {
      if (line.startsWith('>')) {
        finishRecord();
        inRecord = true;
        return;
      }
      if (!inRecord) return;
      for (let i = 0; i < line.length; i++) {
        const code = line.charCodeAt(i);
        if (code <= SPACE) continue;
        current++;
        codes[code < 128 ? code : 127]++;
      }
    },

    result(): FastaStats {
      finishRecord();
      inRecord = false;
      let total = 0;
      let min = Number.POSITIVE_INFINITY;
      let max = 0;
      for (const [length, count] of lengths) {
        total += length * count;
        if (length < min) min = length;
        if (length > max) max = length;
      }

      const count = (upper: number) => codes[upper] + codes[upper + LOWER];
      const acgt = count(65) + count(67) + count(71) + count(84);
      const nBases = count(78);
      const kind = total === 0 ? 'empty' : (acgt + nBases) / total >= 0.9 ? 'nucleotide' : 'protein';

      return {
        sequences,
        totalLength: total,
        minLength: sequences === 0 ? 0 : min,
        maxLength: max,
        meanLength: sequences === 0 ? 0 : total / sequences,
        n50: n50(lengths),
        kind,
        gcFraction: kind === 'nucleotide' && acgt > 0 ? (count(67) + count(71)) / acgt : null,
        nBases,
        lengthHistogram: sortedHistogram(lengths),
      };
    },
  };
}
