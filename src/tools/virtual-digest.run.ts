import { digest, parseEnzymeNames, type Topology } from '../core/motifs/digest';
import type { DigestEnzyme } from '../core/tables/enzymes';
import { formatInteger } from '../lib/format';
import { applyToRecords } from './applyToRecords';
import type { ToolRun } from './types';

const plural = (count: number, word: string) => `${formatInteger(count)} ${word}${count === 1 ? '' : 's'}`;

function ends({ overhang }: DigestEnzyme): string {
  if (overhang === 0) return 'blunt';
  return `${overhang < 0 ? "5'" : "3'"} overhang, ${Math.abs(overhang)} nt`;
}

function report(sequence: string, enzymes: readonly DigestEnzyme[], topology: Topology): string {
  const result = digest(sequence, enzymes, topology);
  const shape = topology === 'circular' ? 'Circular' : 'Linear';
  const cuts = topology === 'circular' ? result.fragments.length : result.fragments.length - 1;
  const cutTable = [
    'Enzyme\tSite\tEnds\tCuts after base',
    ...result.enzymes.map(({ enzyme, cuts: at }) => `${enzyme.name}\t${enzyme.pattern}\t${ends(enzyme)}\t${at.length ? at.join(', ') : 'none'}`),
  ].join('\n');
  const heading = `${shape}, ${formatInteger(sequence.length)} bp.`;
  if (result.enzymes.every(({ cuts: at }) => at.length === 0)) return `${heading} None of these enzymes cut it.\n\n${cutTable}`;

  const fragmentTable = [
    'Fragment\tStart\tEnd\tLength (bp)',
    ...result.fragments.map(({ start, end, length }, i) => `${i + 1}\t${start}\t${end}\t${length}`),
  ].join('\n');
  const across = result.fragments.findIndex(({ start, end }) => start > end);
  const acrossNote = across >= 0 ? `\nFragment ${across + 1} runs across the origin.` : '';
  const sizes = result.fragments.map(({ length }) => length).sort((a, b) => b - a);
  return [
    `${heading} ${plural(cuts, 'cut')}, giving ${plural(result.fragments.length, 'fragment')}.`,
    cutTable,
    fragmentTable + acrossNote,
    `Sizes, largest first: ${sizes.map((size) => `${formatInteger(size)} bp`).join(', ')}`,
  ].join('\n\n');
}

export const run: ToolRun = (input, options) => {
  const enzymes = parseEnzymeNames(String(options.enzymes));
  const topology: Topology = options.topology === 'circular' ? 'circular' : 'linear';
  return applyToRecords(input, (sequence) => report(sequence, enzymes, topology), 'report');
};
