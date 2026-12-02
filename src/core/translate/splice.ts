export interface Range {
  start: number;
  end: number;
}

export function parseRanges(text: string): Range[] {
  const parts = text.split(/[\s,;]+/).filter(Boolean);
  return parts.map((part) => {
    const match = /^(\d+)(?:-|\.\.|:)(\d+)$/.exec(part);
    if (!match) throw new Error(`"${part}" is not a range. Write ranges like 10-25, separated by commas.`);
    const start = Number(match[1]);
    const end = Number(match[2]);
    if (start < 1 || end < start) throw new Error(`"${part}" is not a valid range: positions start at 1 and the end cannot be before the start.`);
    return { start, end };
  });
}

export function removeRanges(sequence: string, ranges: readonly Range[]): string {
  for (const { start, end } of ranges) {
    if (end > sequence.length) throw new Error(`Range ${start}-${end} runs past the end of the ${sequence.length}-base sequence.`);
  }
  const removed = new Uint8Array(sequence.length);
  for (const { start, end } of ranges) removed.fill(1, start - 1, end);
  let kept = '';
  for (let i = 0; i < sequence.length; i++) if (!removed[i]) kept += sequence[i];
  return kept;
}

export function removeIntrons(sequence: string, introns: readonly string[]): string {
  let result = sequence;
  for (const intron of introns) {
    if (!intron) continue;
    if (!result.includes(intron)) throw new Error(`An intron of ${intron.length} bases (${intron.slice(0, 12)}${intron.length > 12 ? '…' : ''}) was not found in the sequence.`);
    result = result.replaceAll(intron, '');
  }
  return result;
}
