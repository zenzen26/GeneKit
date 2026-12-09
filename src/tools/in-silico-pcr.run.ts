import { findPrimerSites, findProducts, type PcrOptions, type PrimerSite } from '../core/pcr/insilicoPcr';
import { complementarity, longestHairpin } from '../core/pcr/complementarity';
import { tmNearestNeighbor } from '../core/stats/meltingTemp';
import { gcContent } from '../core/sequence/composition';
import { formatFasta } from '../core/parse/fasta';
import { formatInteger, formatPercent } from '../lib/format';
import { readRecords, type SequenceRecord } from './applyToRecords';
import { bufferFrom } from './bufferOptions';
import type { ToolRun } from './types';

const MAX_PRODUCTS_SHOWN = 200;
const MAX_SITES_SHOWN = 50;
const TM_DIFFERENCE_LIMIT = 5;
// Close to Primer3's old default limits (ANY 8, END 3), but counted as consecutive pairs.
const ANY_LIMIT = 8;
const THREE_PRIME_LIMIT = 4;
const HAIRPIN_STEM_LIMIT = 4;

const tempFormat = new Intl.NumberFormat('en', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const mismatches = (count: number) => `${formatInteger(count)} mismatch${count === 1 ? '' : 'es'}`;

function readInput(input: string): [SequenceRecord, SequenceRecord, SequenceRecord] {
  const records = input.trimStart().startsWith('>') ? readRecords(input) : [];
  if (records.length !== 3) {
    throw new Error(`Paste three FASTA records in this order: the template, the forward primer, then the reverse primer (found ${records.length}).`);
  }
  for (const record of records) if (!record.sequence) throw new Error(`"${record.id}" has no sequence.`);
  return [records[0], records[1], records[2]];
}

function wholeNumber(value: number, label: string): number {
  if (!Number.isInteger(value)) throw new Error(`${label} must be a whole number.`);
  return value;
}

const siteText = (site: PrimerSite, length: number, n: number) =>
  `${site.strand} ${formatInteger(site.start + 1)}–${formatInteger(((site.start + length - 1) % n) + 1)} (${mismatches(site.mismatches)})`;

function sitesLine(label: string, sites: PrimerSite[], length: number, n: number): string {
  if (sites.length === 0) return `${label}: does not bind.`;
  const shown = sites.slice(0, MAX_SITES_SHOWN).map((site) => siteText(site, length, n));
  const more = sites.length > MAX_SITES_SHOWN ? `; and ${formatInteger(sites.length - MAX_SITES_SHOWN)} more` : '';
  return `${label}: ${shown.join('; ')}${more}`;
}

function tmText(primer: string, options: Parameters<typeof tmNearestNeighbor>[1]): { text: string; tm?: number } {
  if (/[^ACGT]/.test(primer)) return { text: 'not calculated (ambiguity codes)' };
  const tm = tmNearestNeighbor(primer, options);
  return { text: `${tempFormat.format(tm)} °C`, tm };
}

const check = (ok: boolean, text: string) => `${ok ? 'OK   ' : 'Check'}  ${text}`;

function pairChecks(forward: string, reverse: string, options: Parameters<typeof tmNearestNeighbor>[1]): string[] {
  const fTm = tmText(forward, options);
  const rTm = tmText(reverse, options);
  const lines = [
    `Forward: Tm ${fTm.text}, GC ${formatPercent(gcContent(forward))}, ${forward.length} bases`,
    `Reverse: Tm ${rTm.text}, GC ${formatPercent(gcContent(reverse))}, ${reverse.length} bases`,
  ];
  if (fTm.tm !== undefined && rTm.tm !== undefined) {
    const difference = Math.abs(fTm.tm - rTm.tm);
    lines.push(check(difference <= TM_DIFFERENCE_LIMIT, `Tm difference ${TM_DIFFERENCE_LIMIT} °C or less: ${tempFormat.format(difference)} °C`));
  }

  const pairs: [string, string, string, string, string][] = [
    ['Forward with itself', 'forward', forward, 'forward', forward],
    ['Reverse with itself', 'reverse', reverse, 'reverse', reverse],
    ['Forward with reverse', 'forward', forward, 'reverse', reverse],
  ];
  for (const [label, aName, a, bName, b] of pairs) {
    const { any, aThreePrime, bThreePrime } = complementarity(a, b);
    lines.push(check(any.length < ANY_LIMIT, `${label}, longest complementary run anywhere under ${ANY_LIMIT}: ${any.length} bp${any.length ? ` (${a.slice(any.aStart, any.aStart + any.length)})` : ''}`));
    const [length, name, primer] = aThreePrime >= bThreePrime ? [aThreePrime, aName, a] : [bThreePrime, bName, b];
    const end = length ? ` (${primer.slice(-length)} at the ${name} 3′ end)` : '';
    lines.push(check(length < THREE_PRIME_LIMIT, `${label}, complementary run at a 3′ end under ${THREE_PRIME_LIMIT}: ${length} bp${end}`));
  }
  for (const [label, primer] of [['Forward', forward], ['Reverse', reverse]] as const) {
    const hairpin = longestHairpin(primer);
    const detail = hairpin.stem
      ? `${hairpin.stem} bp stem (${primer.slice(hairpin.start, hairpin.start + hairpin.stem)}) with a ${hairpin.loop}-base loop`
      : 'none';
    lines.push(check(hairpin.stem < HAIRPIN_STEM_LIMIT, `${label} hairpin stem under ${HAIRPIN_STEM_LIMIT} bp (loop of 3 or more): ${detail}`));
  }
  return lines;
}

export const run: ToolRun = (input, options) => {
  const [template, forward, reverse] = readInput(input);
  const pcr: PcrOptions = {
    maxMismatches: wholeNumber(Number(options.maxMismatches), 'Mismatches allowed per primer'),
    threePrimeExact: wholeNumber(Number(options.threePrimeExact), '3′ bases that must match exactly'),
    maxProductLength: wholeNumber(Number(options.maxProductLength), 'Longest product'),
    circular: options.circular === true,
  };
  const n = template.sequence.length;
  const products = findProducts(template.sequence, forward.sequence, reverse.sequence, pcr);

  const lines = [
    `Template ${template.id}: ${formatInteger(n)} bp, ${pcr.circular ? 'circular' : 'linear'}`,
    `Forward ${forward.id}: ${forward.sequence}`,
    `Reverse ${reverse.id}: ${reverse.sequence}`,
    `Binding: up to ${mismatches(pcr.maxMismatches)} per primer; the last ${formatInteger(pcr.threePrimeExact)} bases at the 3′ end must match exactly. Products up to ${formatInteger(pcr.maxProductLength)} bp.`,
    '',
    products.length === 0 ? 'No products.' : `${formatInteger(products.length)} product${products.length === 1 ? '' : 's'}:`,
  ];
  if (products.length) {
    const rows = products.slice(0, MAX_PRODUCTS_SHOWN).map((p, i) => [
      String(i + 1),
      formatInteger(p.size),
      `${formatInteger(p.start)}–${formatInteger(p.end)}${p.end < p.start ? ' (crosses origin)' : ''}`,
      p.strand,
      String(p.forward.mismatches),
      String(p.reverse.mismatches),
    ]);
    const table = [['#', 'Size (bp)', 'Start–end', 'Strand', 'Forward mismatches', 'Reverse mismatches'], ...rows];
    const widths = table[0].map((_, column) => Math.max(...table.map((row) => row[column].length)));
    lines.push(...table.map((row) => row.map((cell, column) => cell.padEnd(widths[column])).join('  ').trimEnd()));
    if (products.length > MAX_PRODUCTS_SHOWN) lines.push(`Showing the first ${MAX_PRODUCTS_SHOWN}.`);
    lines.push(
      '',
      'Strand + means the forward primer reads like the template as given; - means it reads like the other strand. Each product is written 5′ to 3′ from the forward primer.',
      '',
      formatFasta(
        products.slice(0, MAX_PRODUCTS_SHOWN).map((p, i) => ({
          id: `product_${i + 1}`,
          description: `product_${i + 1} ${p.size}bp ${p.start}-${p.end} strand=${p.strand}`,
          sequence: p.amplicon,
        })),
      ),
    );
  }

  lines.push(
    '',
    'Binding sites (strand, start–end on the template):',
    sitesLine('Forward', findPrimerSites(template.sequence, forward.sequence, pcr), forward.sequence.length, n),
    sitesLine('Reverse', findPrimerSites(template.sequence, reverse.sequence, pcr), reverse.sequence.length, n),
    '',
    'Primer pair checks (counts of consecutive base pairs, not thermodynamic ΔG):',
    ...pairChecks(forward.sequence, reverse.sequence, bufferFrom(options)),
  );
  return lines.join('\n');
};
