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

export const MAX_ALIGN_LENGTH = 3000;

const DIAGONAL = 1;
const UP = 2;
const LEFT = 3;

function align(a: string, b: string, { match, mismatch, gap }: Scoring, local: boolean): Alignment {
  if (a.length > MAX_ALIGN_LENGTH || b.length > MAX_ALIGN_LENGTH) {
    throw new Error(`Sequences are limited to ${MAX_ALIGN_LENGTH} characters each. Use EMBOSS needle/water or Biopython for longer ones.`);
  }
  const width = b.length + 1;
  const trace = new Uint8Array((a.length + 1) * width);
  let previous = new Float64Array(width);
  let current = new Float64Array(width);
  let best = { score: 0, i: 0, j: 0 };

  if (!local) {
    for (let j = 1; j <= b.length; j++) {
      previous[j] = j * gap;
      trace[j] = LEFT;
    }
  }

  for (let i = 1; i <= a.length; i++) {
    current[0] = local ? 0 : i * gap;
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
    [previous, current] = [current, previous];
  }

  const end = local ? best : { score: previous[b.length], i: a.length, j: b.length };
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

  return { score: end.score, a: alignedA, b: alignedB, aStart: i, aEnd: end.i, bStart: j, bEnd: end.j };
}

export const alignGlobal = (a: string, b: string, scoring: Scoring) => align(a, b, scoring, false);
export const alignLocal = (a: string, b: string, scoring: Scoring) => align(a, b, scoring, true);
