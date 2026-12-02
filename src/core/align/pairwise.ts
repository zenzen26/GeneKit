export interface Scoring {
  match: number;
  mismatch: number;
  gap: number;
}

export interface Alignment {
  score: number;
  a: string;
  b: string;
  aStart: number;
  aEnd: number;
  bStart: number;
  bEnd: number;
}

export type FreeOverhang = 'none' | 'a' | 'b' | 'both';

export const MAX_ALIGN_LENGTH = 3000;

const DIAGONAL = 1;
const UP = 2;
const LEFT = 3;

function align(a: string, b: string, { match, mismatch, gap }: Scoring, local: boolean, overhang: FreeOverhang): Alignment {
  if (a.length > MAX_ALIGN_LENGTH || b.length > MAX_ALIGN_LENGTH) {
    throw new Error(`Sequences are limited to ${MAX_ALIGN_LENGTH} characters each. Use EMBOSS needle/water or Biopython for longer ones.`);
  }
  const freeA = overhang === 'a' || overhang === 'both';
  const freeB = overhang === 'b' || overhang === 'both';
  const width = b.length + 1;
  const trace = new Uint8Array((a.length + 1) * width);
  let previous = new Float64Array(width);
  let current = new Float64Array(width);
  const lastColumn = new Float64Array(a.length + 1);
  let best = { score: 0, i: 0, j: 0 };

  if (!local) {
    for (let j = 1; j <= b.length; j++) {
      previous[j] = freeB ? 0 : j * gap;
      trace[j] = LEFT;
    }
  }
  lastColumn[0] = previous[b.length];

  for (let i = 1; i <= a.length; i++) {
    current[0] = local || freeA ? 0 : i * gap;
    trace[i * width] = local ? 0 : UP;
    for (let j = 1; j <= b.length; j++) {
      const diagonal = previous[j - 1] + (a[i - 1] === b[j - 1] ? match : mismatch);
      const up = previous[j] + gap;
      const left = current[j - 1] + gap;
      let score = diagonal;
      let direction = DIAGONAL;
      if (up > score) {
        score = up;
        direction = UP;
      }
      if (left > score) {
        score = left;
        direction = LEFT;
      }
      if (local && score <= 0) {
        score = 0;
        direction = 0;
      }
      current[j] = score;
      trace[i * width + j] = direction;
      if (local && score > best.score) best = { score, i, j };
    }
    lastColumn[i] = current[b.length];
    [previous, current] = [current, previous];
  }

  let end = local ? best : { score: previous[b.length], i: a.length, j: b.length };
  if (!local && freeA) {
    for (let i = 0; i <= a.length; i++) if (lastColumn[i] > end.score) end = { score: lastColumn[i], i, j: b.length };
  }
  if (!local && freeB) {
    for (let j = 0; j <= b.length; j++) if (previous[j] > end.score) end = { score: previous[j], i: a.length, j };
  }

  let { i, j } = end;
  let alignedA = '';
  let alignedB = '';
  while (i > 0 || j > 0) {
    const direction = trace[i * width + j];
    if (local && direction === 0) break;
    if (direction === DIAGONAL) {
      alignedA = a[--i] + alignedA;
      alignedB = b[--j] + alignedB;
    } else if (direction === UP) {
      alignedA = a[--i] + alignedA;
      alignedB = '-' + alignedB;
    } else {
      alignedA = '-' + alignedA;
      alignedB = b[--j] + alignedB;
    }
  }

  let aEnd = end.i;
  let bEnd = end.j;
  if (!local && end.i < a.length) {
    alignedA += a.slice(end.i);
    alignedB += '-'.repeat(a.length - end.i);
    aEnd = a.length;
  }
  if (!local && end.j < b.length) {
    alignedA += '-'.repeat(b.length - end.j);
    alignedB += b.slice(end.j);
    bEnd = b.length;
  }

  return { score: end.score, a: alignedA, b: alignedB, aStart: i, aEnd, bStart: j, bEnd };
}

export const alignGlobal = (a: string, b: string, scoring: Scoring) => align(a, b, scoring, false, 'none');
export const alignLocal = (a: string, b: string, scoring: Scoring) => align(a, b, scoring, true, 'none');
export const alignSemiGlobal = (a: string, b: string, scoring: Scoring, overhang: Exclude<FreeOverhang, 'none'>) =>
  align(a, b, scoring, false, overhang);
