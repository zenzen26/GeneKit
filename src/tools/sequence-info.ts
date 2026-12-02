import { baseCounts, gcContent } from '../core/sequence/composition';
import { detectType, invalidCharacters } from '../core/sequence/clean';
import { applyToRecords } from './applyToRecords';
import { formatInteger, formatPercent } from '../lib/format';
import type { Tool } from './types';

const TYPE_LABELS = { dna: 'DNA', rna: 'RNA', protein: 'Protein', unknown: 'Unknown' } as const;

function describe(sequence: string): string {
  const type = detectType(sequence);
  const lines = [`Type: ${TYPE_LABELS[type]}`, `Length: ${formatInteger(sequence.length)}`];
  if (type === 'dna' || type === 'rna') lines.push(`GC content: ${formatPercent(gcContent(sequence))}`);
  if (type !== 'unknown') {
    const bad = invalidCharacters(sequence, type);
    lines.push(`Invalid characters: ${bad.length ? bad.join(' ') : 'none'}`);
  }
  const counts = [...baseCounts(sequence)].map(([char, n]) => `${char} ${formatInteger(n)} (${formatPercent(n / sequence.length)})`);
  if (counts.length) lines.push(`Composition: ${counts.join(', ')}`);
  return lines.join('\n');
}

export const sequenceInfoTool: Tool = {
  id: 'sequence-info',
  name: 'Sequence Info',
  category: 'Sequence',
  description: 'Detects DNA, RNA or protein, then reports length, GC content, invalid characters and composition.',
  input: 'any',
  output: 'report',
  run: (input) => applyToRecords(input, describe, 'report'),
};
