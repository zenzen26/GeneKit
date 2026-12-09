import { AMINO_ACID_BY_LETTER } from '../core/tables/aminoAcids';
import { type GeneticCodeKey } from '../core/tables/codons';
import { codonUsage } from '../core/translate/codonUsage';
import { formatInteger, formatPercent } from '../lib/format';
import { applyToRecords } from './applyToRecords';
import type { ToolRun } from './types';

const plural = (n: number, word: string) => `${formatInteger(n)} ${word}${n === 1 ? '' : 's'}`;

function report(sequence: string, code: GeneticCodeKey): string {
  const usage = codonUsage(sequence, code);
  if (usage.codons === 0) return 'No complete codon of A, C, G and T to count.';

  const cai = usage.cai === null ? 'not calculated (the E. coli weights need genetic code 1 or 11)' : usage.cai.toFixed(3);
  const lines = [
    `Codons: ${formatInteger(usage.codons)}`,
    `GC: ${formatPercent(usage.gc)} (GC1 ${formatPercent(usage.gc1)}, GC2 ${formatPercent(usage.gc2)}, GC3 ${formatPercent(usage.gc3)})`,
    `CAI (E. coli, Sharp & Li 1987): ${cai}`,
  ];
  if (usage.trailing > 0) lines.push(`Note: ${plural(usage.trailing, 'base')} after the last full codon ignored.`);
  if (usage.ambiguous > 0) lines.push(`Note: ${plural(usage.ambiguous, 'codon')} with letters other than A, C, G and T left out.`);
  if (usage.internalStops.length > 0) {
    lines.push(`Note: ${plural(usage.internalStops.length, 'internal stop codon')} (codon ${usage.internalStops.map(formatInteger).join(', ')}).`);
  }
  lines.push('Codon\tAmino acid\tCount\tPer thousand\tRSCU');
  for (const { codon, aminoAcid, count, perThousand, rscu } of usage.rows) {
    const name = aminoAcid === '*' ? 'Stop' : AMINO_ACID_BY_LETTER[aminoAcid].three;
    lines.push(`${codon}\t${name}\t${count}\t${perThousand.toFixed(1)}\t${rscu === null ? '-' : rscu.toFixed(2)}`);
  }
  return lines.join('\n');
}

export const run: ToolRun = (input, options) =>
  applyToRecords(input, (sequence) => report(sequence, options.code as GeneticCodeKey), 'report');
