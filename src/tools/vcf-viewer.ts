import { createVcfReader, type VcfRecord } from '../core/parse/vcf';
import { alleleFractionOf, depthOf, passesFilter, type VariantFilter } from '../core/variants/filter';
import { recordType } from '../core/variants/classify';
import { createVcfSummary } from '../core/variants/summary';
import { formatInteger } from '../lib/format';
import type { Tool } from './types';

const MAX_CELL = 30;
const fractionFormat = new Intl.NumberFormat('en', { minimumFractionDigits: 3, maximumFractionDigits: 4 });
const ratioFormat = new Intl.NumberFormat('en', { minimumFractionDigits: 2, maximumFractionDigits: 4 });

const clip = (text: string) => (text.length > MAX_CELL ? `${text.slice(0, MAX_CELL - 1)}…` : text);

function row(record: VcfRecord): string {
  const depth = depthOf(record);
  const fraction = alleleFractionOf(record);
  return [
    record.chrom,
    record.pos,
    clip(record.ref),
    clip(record.alt.join(',') || '.'),
    record.qual ?? '.',
    record.filter?.join(';') ?? '.',
    depth ?? '.',
    fraction === null ? '.' : fractionFormat.format(fraction),
    recordType(record),
  ].join('\t');
}

export const vcfViewerTool: Tool = {
  id: 'vcf-viewer',
  name: 'VCF Viewer',
  category: 'Formats',
  description:
    'Turns a VCF into a readable table and filters it. Depth and allele fraction come from the INFO column (DP, AF), or from the first sample (DP, AF, VAF, HF). A variant that lacks a field you filter on is left out. Set a number to 0 to switch that filter off.',
  input: 'any',
  output: 'report',
  fixedWidth: true,
  options: [
    { id: 'passOnly', label: 'PASS only', type: 'checkbox', default: false },
    { id: 'minQual', label: 'Minimum QUAL', type: 'number', default: 0, min: 0, max: 1000000 },
    { id: 'minDepth', label: 'Minimum depth', type: 'number', default: 0, min: 0, max: 1000000 },
    { id: 'minAf', label: 'Minimum allele fraction', type: 'number', default: 0, min: 0, max: 1 },
    { id: 'maxAf', label: 'Maximum allele fraction', type: 'number', default: 1, min: 0, max: 1 },
    {
      id: 'type',
      label: 'Type',
      type: 'select',
      choices: [
        { value: 'all', label: 'All variants' },
        { value: 'snv', label: 'SNVs only' },
        { value: 'indel', label: 'Indels only' },
      ],
      default: 'all',
    },
    { id: 'chrom', label: 'Chromosome', type: 'text', default: '', placeholder: 'chrM' },
    { id: 'maxRows', label: 'Rows to show', type: 'number', default: 100, min: 1, max: 10000 },
  ],
  run: (input, options) => {
    const filter: VariantFilter = {
      passOnly: options.passOnly === true,
      type: options.type as VariantFilter['type'],
    };
    if (Number(options.minQual) > 0) filter.minQual = Number(options.minQual);
    if (Number(options.minDepth) > 0) filter.minDepth = Number(options.minDepth);
    if (Number(options.minAf) > 0) filter.minAlleleFraction = Number(options.minAf);
    if (Number(options.maxAf) < 1) filter.maxAlleleFraction = Number(options.maxAf);
    if (String(options.chrom).trim()) filter.chrom = String(options.chrom).trim();
    if (Number(options.minAf) > Number(options.maxAf)) throw new Error('Minimum allele fraction cannot be larger than the maximum.');

    const reader = createVcfReader();
    const matching = createVcfSummary();
    const shown: string[] = [];
    const limit = Number(options.maxRows);
    let total = 0;

    for (const line of input.split(/\r?\n/)) {
      const record = reader.push(line);
      if (!record) continue;
      total++;
      if (!passesFilter(record, filter)) continue;
      matching.add(record);
      if (shown.length < limit) shown.push(row(record));
    }

    if (total === 0) throw new Error('No variants found. Is this a VCF file? Records have at least 8 tab-separated columns.');
    const summary = matching.result();
    if (summary.variants === 0) return `${formatInteger(total)} variants in the file, none match the filters.`;

    const lines = [
      `${formatInteger(total)} variants in the file, ${formatInteger(summary.variants)} match the filters${summary.variants > shown.length ? `, showing the first ${formatInteger(shown.length)}` : ''}.`,
    ];
    if (summary.transitions + summary.transversions > 0) {
      lines.push(
        `Ts/Tv of the matching SNVs: ${summary.tsTv === null ? 'not defined (no transversions)' : ratioFormat.format(summary.tsTv)} (${formatInteger(summary.transitions)} transitions, ${formatInteger(summary.transversions)} transversions)`,
      );
    }
    lines.push('', 'CHROM\tPOS\tREF\tALT\tQUAL\tFILTER\tDEPTH\tAF\tTYPE', ...shown);
    return lines.join('\n');
  },
};
