import type { StatsOutcome } from '../workers/scan';
import { formatInteger, formatPercent, formatSize } from './format';

const decimal = new Intl.NumberFormat('en', { maximumFractionDigits: 1 });

export const ENCODING_LABELS = {
  phred33: 'Phred+33',
  phred64: 'Phred+64',
  ambiguous: 'Ambiguous (all quality values are high); assumed Phred+33',
} as const;

/** "a 3, b 2, …" for the first few, with how many more. */
function listCounts(counts: readonly [string, number][], max = 12): string {
  const shown = counts.slice(0, max).map(([name, count]) => `${name} ${formatInteger(count)}`).join(', ');
  return counts.length > max ? `${shown}, and ${formatInteger(counts.length - max)} more` : shown || 'none';
}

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

  if (outcome.kind === 'genbank') {
    const s = outcome.stats;
    lines.push(
      'Format: GenBank',
      `Records: ${formatInteger(s.records)}`,
      `Length (from LOCUS): total ${formatInteger(s.totalLength)}, min ${formatInteger(s.length.min)}, mean ${decimal.format(s.length.mean)}, max ${formatInteger(s.length.max)}`,
      `Molecules: ${listCounts(s.byMolecule)}`,
      `Organisms: ${listCounts(s.organisms)}`,
      `Features: ${formatInteger(s.features)} (${listCounts(s.featuresByType)})`,
    );
    if (s.withoutSequence > 0) lines.push(`Records without a sequence (no ORIGIN): ${formatInteger(s.withoutSequence)}`);
    for (const m of s.lengthMismatches) lines.push(`Length mismatch: ${m.name} says ${formatInteger(m.declared)} but has ${formatInteger(m.actual)}`);
  }

  if (outcome.kind === 'gff') {
    const s = outcome.stats;
    lines.push(
      `Format: ${s.dialect === 'gtf' ? 'GTF' : 'GFF3'}`,
      `Features: ${formatInteger(s.features)}`,
      `Types: ${listCounts(s.byType)}`,
      `Sequences: ${formatInteger(s.bySequence.length)} (${listCounts(s.bySequence)})`,
      `Strands: + ${formatInteger(s.strands['+'])}, - ${formatInteger(s.strands['-'])}, unstranded ${formatInteger(s.strands['.'] + s.strands['?'])}`,
      `Feature length: min ${formatInteger(s.length.min)}, mean ${decimal.format(s.length.mean)}, max ${formatInteger(s.length.max)}`,
    );
  }

  if (outcome.kind === 'bed') {
    const s = outcome.stats;
    lines.push(
      `Format: BED (${s.columns.min === s.columns.max ? s.columns.max : `${s.columns.min} to ${s.columns.max}`} columns)`,
      `Intervals: ${formatInteger(s.intervals)}`,
      `Chromosomes: ${formatInteger(s.byChromosome.length)} (${listCounts(s.byChromosome)})`,
      `Total length (overlaps counted twice): ${formatInteger(s.length.total)}`,
      `Interval length: min ${formatInteger(s.length.min)}, mean ${decimal.format(s.length.mean)}, max ${formatInteger(s.length.max)}`,
    );
  }

  if (outcome.error) lines.push(`Problem: ${outcome.error.message}`);
  return lines.join('\n');
}
