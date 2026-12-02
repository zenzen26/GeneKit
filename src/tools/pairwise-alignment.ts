import { alignGlobal, alignLocal, alignSemiGlobal, type Alignment } from '../core/align/pairwise';
import { readFastaRecords } from './applyToRecords';
import { formatInteger, formatPercent } from '../lib/format';
import type { Tool } from './types';

const BLOCK = 60;

const MODE_LABELS = {
  global: 'Global alignment',
  local: 'Local alignment',
  fit: 'Fitting alignment',
  overlap: 'Overlap alignment',
} as const;

type Mode = keyof typeof MODE_LABELS;

function coveredRegion(alignment: Alignment): { first: [number, number]; second: [number, number] } | null {
  const { a, b } = alignment;
  const both = [...a].map((c, i) => c !== '-' && b[i] !== '-');
  const from = both.indexOf(true);
  const to = both.lastIndexOf(true);
  if (from === -1) return null;
  const letters = (text: string, end: number) => [...text.slice(0, end)].filter((c) => c !== '-').length;
  return {
    first: [letters(a, from) + 1, letters(a, to + 1)],
    second: [letters(b, from) + 1, letters(b, to + 1)],
  };
}

function formatBlocks(alignment: Alignment, nameA: string, nameB: string): string {
  const width = Math.max(nameA.length, nameB.length, 1);
  const { a, b } = alignment;
  const lines: string[] = [];
  let posA = alignment.aStart;
  let posB = alignment.bStart;
  for (let i = 0; i < a.length; i += BLOCK) {
    const rowA = a.slice(i, i + BLOCK);
    const rowB = b.slice(i, i + BLOCK);
    const marks = [...rowA].map((c, k) => (c === '-' || rowB[k] === '-' ? ' ' : c === rowB[k] ? '|' : '.')).join('');
    const nextA = posA + [...rowA].filter((c) => c !== '-').length;
    const nextB = posB + [...rowB].filter((c) => c !== '-').length;
    const num = (n: number) => String(n).padStart(5);
    lines.push(
      `${nameA.padEnd(width)} ${num(posA + 1)} ${rowA} ${nextA}`,
      `${''.padEnd(width)} ${''.padEnd(5)} ${marks}`,
      `${nameB.padEnd(width)} ${num(posB + 1)} ${rowB} ${nextB}`,
      '',
    );
    posA = nextA;
    posB = nextB;
  }
  return lines.join('\n').trimEnd();
}

export const pairwiseAlignmentTool: Tool = {
  id: 'pairwise-alignment',
  name: 'Pairwise Alignment',
  category: 'Alignment',
  description:
    'Aligns two sequences with a simple match, mismatch and linear gap score: global (Needleman-Wunsch), local (Smith-Waterman), fitting (the second sequence aligned inside the first, with no penalty for the first sequence overhanging) or overlap (overhang free at both ends, for joining reads). Paste two FASTA records.',
  input: 'any',
  output: 'report',
  fixedWidth: true,
  options: [
    {
      id: 'mode',
      label: 'Mode',
      type: 'select',
      choices: [
        { value: 'global', label: 'Global (end to end)' },
        { value: 'local', label: 'Local (best matching region)' },
        { value: 'fit', label: 'Fitting (second sequence inside the first)' },
        { value: 'overlap', label: 'Overlap (free ends on both)' },
      ],
      default: 'global',
    },
    { id: 'match', label: 'Match', type: 'number', default: 2, min: -100, max: 100 },
    { id: 'mismatch', label: 'Mismatch', type: 'number', default: -1, min: -100, max: 100 },
    { id: 'gap', label: 'Gap', type: 'number', default: -2, min: -100, max: 100 },
  ],
  run: (input, options) => {
    const records = readFastaRecords(input, 2);
    const [first, second] = records;
    const scoring = { match: Number(options.match), mismatch: Number(options.mismatch), gap: Number(options.gap) };
    const requested = String(options.mode);
    const mode = (requested in MODE_LABELS ? requested : 'global') as Mode;
    const alignment =
      mode === 'local'
        ? alignLocal(first.sequence, second.sequence, scoring)
        : mode === 'fit'
          ? alignSemiGlobal(first.sequence, second.sequence, scoring, 'a')
          : mode === 'overlap'
            ? alignSemiGlobal(first.sequence, second.sequence, scoring, 'both')
            : alignGlobal(first.sequence, second.sequence, scoring);
    const region = mode === 'fit' || mode === 'overlap' ? coveredRegion(alignment) : null;

    const columns = alignment.a.length;
    const identical = [...alignment.a].filter((c, i) => c !== '-' && c === alignment.b[i]).length;
    const summary = [
      `${MODE_LABELS[mode]}, score ${formatInteger(alignment.score)}`,
      region ? `Aligned part: positions ${region.first[0]}-${region.first[1]} of the first sequence, ${region.second[0]}-${region.second[1]} of the second` : '',
      columns ? `Identity: ${formatInteger(identical)}/${formatInteger(columns)} (${formatPercent(identical / columns)})` : 'No matching region.',
      records.length > 2 ? `Aligned the first two of ${records.length} records.` : '',
    ].filter(Boolean);
    return columns ? `${summary.join('\n')}\n\n${formatBlocks(alignment, first.id, second.id)}` : summary.join('\n');
  },
};
