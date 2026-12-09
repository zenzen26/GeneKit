import { gcWindows, ISLAND_MIN_LENGTH, mergeIslands } from '../core/sequence/gcWindows';
import { formatInteger } from '../lib/format';
import { applyToRecords } from './applyToRecords';
import type { ToolRun } from './types';

const orDash = (value: number | null, digits: number) => (value === null ? '-' : value.toFixed(digits));

function report(sequence: string, size: number, step: number): string {
  const windows = gcWindows(sequence, size, step);
  if (windows.length === 0) return `The sequence (${formatInteger(sequence.length)} bases) is shorter than the window.`;

  const lines: string[] = [];
  if (size < ISLAND_MIN_LENGTH) {
    lines.push(`CpG islands not checked: they need windows of at least ${ISLAND_MIN_LENGTH} bases.`);
  } else {
    const islands = mergeIslands(windows);
    lines.push(`CpG-island-like regions (GC above 50%, CpG o/e above 0.6): ${formatInteger(islands.length)}`);
    if (islands.length > 0) {
      lines.push('Start\tEnd\tLength');
      for (const { start, end } of islands) lines.push(`${start}\t${end}\t${end - start + 1}`);
    }
  }
  const tail = sequence.length - windows.at(-1)!.end;
  const uncovered = tail > 0 ? `; the last ${formatInteger(tail)} bases are in no full window` : '';
  lines.push(`Windows: ${formatInteger(windows.length)} of ${formatInteger(size)} bases, every ${formatInteger(step)} bases${uncovered}`);
  lines.push('Start\tEnd\tGC %\tGC skew\tCpG o/e\tIsland-like');
  for (const w of windows) {
    lines.push(`${w.start}\t${w.end}\t${(w.gc * 100).toFixed(2)}\t${orDash(w.skew, 4)}\t${orDash(w.cpgRatio, 3)}\t${w.islandLike ? 'yes' : 'no'}`);
  }
  return lines.join('\n');
}

export const run: ToolRun = (input, options) =>
  applyToRecords(input, (sequence) => report(sequence, Math.floor(Number(options.window)), Math.floor(Number(options.step))), 'report');
