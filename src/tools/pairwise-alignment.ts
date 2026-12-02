import { alignGlobal, alignLocal, type Alignment } from '../core/align/pairwise';
import { readRecords } from './applyToRecords';
import { formatInteger, formatPercent } from '../lib/format';
import type { Tool } from './types';

const BLOCK = 60;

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
    'Aligns two sequences (Needleman-Wunsch for global, Smith-Waterman for local) with a simple match, mismatch and linear gap score. Paste two FASTA records.',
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
      ],
      default: 'global',
    },
    { id: 'match', label: 'Match', type: 'number', default: 2, min: -100, max: 100 },
    { id: 'mismatch', label: 'Mismatch', type: 'number', default: -1, min: -100, max: 100 },
    { id: 'gap', label: 'Gap', type: 'number', default: -2, min: -100, max: 100 },
  ],
  run: (input, options) => {
    const records = readRecords(input);
    if (!input.trimStart().startsWith('>') || records.length < 2) {
      throw new Error('Paste two sequences as FASTA, each starting with a ">" header line.');
    }
    const [first, second] = records;
    const scoring = { match: Number(options.match), mismatch: Number(options.mismatch), gap: Number(options.gap) };
    const alignment = (options.mode === 'local' ? alignLocal : alignGlobal)(first.sequence, second.sequence, scoring);

    const columns = alignment.a.length;
    const identical = [...alignment.a].filter((c, i) => c !== '-' && c === alignment.b[i]).length;
    const summary = [
      `${options.mode === 'local' ? 'Local' : 'Global'} alignment, score ${formatInteger(alignment.score)}`,
      columns ? `Identity: ${formatInteger(identical)}/${formatInteger(columns)} (${formatPercent(identical / columns)})` : 'No matching region.',
      records.length > 2 ? `Aligned the first two of ${records.length} records.` : '',
    ].filter(Boolean);
    return columns ? `${summary.join('\n')}\n\n${formatBlocks(alignment, first.id, second.id)}` : summary.join('\n');
  },
};
