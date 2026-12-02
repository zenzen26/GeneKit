import type { FastqRecord } from '../parse/fastq';
import { n50, sortedHistogram } from './lengths';

export const MAX_QUALITY_POSITIONS = 2000;

export type QualityEncoding = 'phred33' | 'phred64' | 'ambiguous';

export interface FastqStats {
  reads: number;
  bases: number;
  minLength: number;
  maxLength: number;
  meanLength: number;
  n50: number;
  gcFraction: number;
  nBases: number;
  invalidBases: number;
  badQualityChars: number;
  q20Fraction: number;
  q30Fraction: number;
  encoding: QualityEncoding;
  meanQualityByPosition: number[];
  positionsCapped: boolean;
  lengthHistogram: [number, number][];
}

const A = 65;
const C = 67;
const G = 71;
const T = 84;
const N = 78;
const LOWER = 32;

export function detectEncoding(minCode: number, maxCode: number): QualityEncoding {
  if (minCode < 59) return 'phred33';
  if (minCode >= 64 && maxCode > 74) return 'phred64';
  return 'ambiguous';
}

export function createFastqStats() {
  let reads = 0;
  let bases = 0;
  let minLength = Number.POSITIVE_INFINITY;
  let maxLength = 0;
  const lengths = new Map<number, number>();
  const baseCodes = new Uint32Array(128);
  const qualityCodes = new Uint32Array(128);
  let capacity = 256;
  let positionSums = new Float64Array(capacity);
  let positionCounts = new Uint32Array(capacity);

  function grow(needed: number) {
    while (capacity < needed) capacity *= 2;
    const sums = new Float64Array(capacity);
    const counts = new Uint32Array(capacity);
    sums.set(positionSums);
    counts.set(positionCounts);
    positionSums = sums;
    positionCounts = counts;
  }

  return {
    add({ sequence, quality }: FastqRecord): void {
      const length = sequence.length;
      reads++;
      bases += length;
      lengths.set(length, (lengths.get(length) ?? 0) + 1);
      if (length < minLength) minLength = length;
      if (length > maxLength) maxLength = length;

      for (let i = 0; i < length; i++) {
        const code = sequence.charCodeAt(i);
        baseCodes[code < 128 ? code : 127]++;
      }

      const tracked = Math.min(length, MAX_QUALITY_POSITIONS);
      if (tracked > capacity) grow(tracked);
      for (let i = 0; i < length; i++) {
        const code = quality.charCodeAt(i);
        qualityCodes[code < 128 ? code : 127]++;
        if (i < tracked) {
          positionSums[i] += code;
          positionCounts[i]++;
        }
      }
    },

    result(): FastqStats {
      const count = (upper: number) => baseCodes[upper] + baseCodes[upper + LOWER];
      const acgt = count(A) + count(C) + count(G) + count(T);

      let minCode = 127;
      let maxCode = 0;
      let badQualityChars = qualityCodes[127];
      for (let code = 0; code < 127; code++) {
        if (qualityCodes[code] === 0) continue;
        if (code < minCode) minCode = code;
        if (code > maxCode) maxCode = code;
        if (code < 33) badQualityChars += qualityCodes[code];
      }
      const encoding = reads === 0 ? 'ambiguous' : detectEncoding(minCode, maxCode);
      const offset = encoding === 'phred64' ? 64 : 33;

      let q20 = 0;
      let q30 = 0;
      for (let code = 0; code < 127; code++) {
        if (code - offset >= 20) q20 += qualityCodes[code];
        if (code - offset >= 30) q30 += qualityCodes[code];
      }

      const positions = Math.min(maxLength, MAX_QUALITY_POSITIONS);
      return {
        reads,
        bases,
        minLength: reads === 0 ? 0 : minLength,
        maxLength,
        meanLength: reads === 0 ? 0 : bases / reads,
        n50: n50(lengths),
        gcFraction: acgt === 0 ? 0 : (count(C) + count(G)) / acgt,
        nBases: count(N),
        invalidBases: bases - acgt - count(N),
        badQualityChars,
        q20Fraction: bases === 0 ? 0 : q20 / bases,
        q30Fraction: bases === 0 ? 0 : q30 / bases,
        encoding,
        meanQualityByPosition: Array.from({ length: positions }, (_, i) => positionSums[i] / positionCounts[i] - offset),
        positionsCapped: maxLength > MAX_QUALITY_POSITIONS,
        lengthHistogram: sortedHistogram(lengths),
      };
    },
  };
}
