import { formatFasta } from '../core/parse/fasta';
import { extractFeature, parseGenBank, type GenBankFeature, type GenBankRecord } from '../core/parse/genbank';
import type { GeneticCodeKey } from '../core/tables/codons';
import { translate } from '../core/translate/translate';
import { formatInteger } from '../lib/format';
import type { Tool } from './types';

const STRANDS = { 1: '+', '-1': '-', 0: 'mixed' } as const;
const CODE_BY_TABLE: Record<string, GeneticCodeKey> = { '1': 'standard', '2': 'vertebrateMito' };

const first = (feature: GenBankFeature, key: string) => feature.qualifiers[key]?.[0] ?? '';
const nameOf = (record: GenBankRecord, feature: GenBankFeature) => first(feature, 'gene') || first(feature, 'locus_tag') || record.id;

function proteinOf(record: GenBankRecord, feature: GenBankFeature): string {
  const given = first(feature, 'translation');
  if (given) return given;
  const tableId = first(feature, 'transl_table') || '1';
  const code = CODE_BY_TABLE[tableId];
  if (!code) throw new Error(`${nameOf(record, feature)} has no translation, and genetic code table ${tableId} is not supported.`);
  const start = Math.max(1, Number(first(feature, 'codon_start') || '1')) - 1;
  return translate(extractFeature(record, feature).slice(start), { code, toStop: true });
}

export const genbankConvertTool: Tool = {
  id: 'genbank-convert',
  name: 'GenBank Convert',
  category: 'Formats',
  description:
    'Reads a GenBank file and gives you its sequence as FASTA, a table of its features, or the proteins encoded by its CDS features (from the /translation qualifier, or translated from the sequence).',
  input: 'any',
  output: 'any',
  fixedWidth: true,
  options: [
    {
      id: 'output',
      label: 'Output',
      type: 'select',
      choices: [
        { value: 'fasta', label: 'Sequence as FASTA' },
        { value: 'features', label: 'Feature table' },
        { value: 'proteins', label: 'CDS proteins as FASTA' },
      ],
      default: 'fasta',
    },
    { id: 'featureType', label: 'Feature type (table only)', type: 'text', default: '', placeholder: 'CDS' },
  ],
  run: (input, options) => {
    const records = parseGenBank(input);
    if (records.length === 0) throw new Error('No GenBank records found. A GenBank file starts with a LOCUS line.');

    if (options.output === 'features') {
      const wanted = String(options.featureType).trim().toLowerCase();
      return records
        .map((record) => {
          const features = record.features.filter((f) => !wanted || f.type.toLowerCase() === wanted);
          const rows = features.map((f) => [f.type, f.location, STRANDS[f.strand], first(f, 'gene') || first(f, 'locus_tag'), first(f, 'product')].join('\t'));
          return [`# ${record.id}: ${formatInteger(features.length)} features, ${formatInteger(record.sequence.length)} bases`, 'Type\tLocation\tStrand\tGene\tProduct', ...rows].join('\n');
        })
        .join('\n\n');
    }

    if (options.output === 'proteins') {
      const proteins = records.flatMap((record) =>
        record.features
          .filter((feature) => feature.type === 'CDS')
          .map((feature) => ({
            id: nameOf(record, feature),
            description: [nameOf(record, feature), first(feature, 'product'), `[${record.id} ${feature.location}]`].filter(Boolean).join(' '),
            sequence: proteinOf(record, feature),
          })),
      );
      if (proteins.length === 0) throw new Error('No CDS features found in this file.');
      return formatFasta(proteins);
    }

    return formatFasta(records.map((record) => ({ id: record.id, description: `${record.id} ${record.description}`.trim(), sequence: record.sequence })));
  },
};
