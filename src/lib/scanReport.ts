import type { StatsOutcome } from '../workers/scan';
import { formatInteger, formatPercent, formatSize } from './format';

const decimal = new Intl.NumberFormat('en', { maximumFractionDigits: 1 });

export const ENCODING_LABELS = {
  phred33: 'Phred+33',
  phred64: 'Phred+64',
  ambiguous: 'Ambiguous (all quality values are high); assumed Phred+33',
} as const;

export function formatStatsReport(fileName: string, outcome: StatsOutcome): string {
  const lines = [
    `File: ${fileName} (${formatSize(outcome.fileBytes)}${outcome.gzip ? ', gzip' : ''})`,
  ];

  if (outcome.kind === 'fastq') {
    const s = outcome.stats;
    lines.push(
      'Format: FASTQ',
      `Reads: ${formatInteger(s.reads)}`,
      `Bases: ${formatInteger(s.bases)}`,
      `Read length: min ${formatInteger(s.minLength)}, mean ${decimal.format(s.meanLength)}, max ${formatInteger(s.maxLength)}, N50 ${formatInteger(s.n50)}`,
      `GC content: ${formatPercent(s.gcFraction)}`,
      `N bases: ${formatInteger(s.nBases)}`,
      `Quality encoding: ${ENCODING_LABELS[s.encoding]}`,
      `Bases at Q20 or better: ${formatPercent(s.q20Fraction)}`,
      `Bases at Q30 or better: ${formatPercent(s.q30Fraction)}`,
      `Invalid bases: ${formatInteger(s.invalidBases)}`,
      `Invalid quality characters: ${formatInteger(s.badQualityChars)}`,
    );
  } else if (outcome.kind === 'fasta') {
    const s = outcome.stats;
    lines.push(
      `Format: FASTA (${s.kind})`,
      `Sequences: ${formatInteger(s.sequences)}`,
      `Total length: ${formatInteger(s.totalLength)}`,
      `Sequence length: min ${formatInteger(s.minLength)}, mean ${decimal.format(s.meanLength)}, max ${formatInteger(s.maxLength)}, N50 ${formatInteger(s.n50)}`,
    );
    if (s.gcFraction !== null) lines.push(`GC content: ${formatPercent(s.gcFraction)}`, `N bases: ${formatInteger(s.nBases)}`);
  }

  if (outcome.kind === 'vcf') {
    const s = outcome.stats;
    lines.push(
      'Format: VCF',
      `Variants: ${formatInteger(s.variants)}`,
      `SNVs: ${formatInteger(s.byType.SNV)}, MNVs: ${formatInteger(s.byType.MNV)}, insertions: ${formatInteger(s.byType.insertion)}, deletions: ${formatInteger(s.byType.deletion)}, other indels: ${formatInteger(s.byType.indel)}, mixed or other: ${formatInteger(s.byType.mixed + s.byType.other)}`,
      `PASS: ${formatInteger(s.pass)}, not PASS: ${formatInteger(s.notPass)}`,
      `Ts/Tv of SNVs: ${s.tsTv === null ? 'not defined' : s.tsTv.toFixed(2)} (${formatInteger(s.transitions)} transitions, ${formatInteger(s.transversions)} transversions)`,
      `Samples: ${formatInteger(s.samples.length)}`,
      `Chromosomes: ${s.chromosomes.map(([name, count]) => `${name} ${formatInteger(count)}`).join(', ')}`,
    );
  }

  if (outcome.error) lines.push(`Problem: ${outcome.error.message}`);
  return lines.join('\n');
}
