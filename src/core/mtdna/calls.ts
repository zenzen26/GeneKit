import { createVcfReader, type VcfHeader, type VcfRecord, type VcfValue } from '../parse/vcf';
import { FormatError } from '../parse/FormatError';
import { PLACEHOLDER_POSITION, RCRS_LENGTH, describeEffect, locusNames, proteinEffects, refBase } from './annotate';

export interface MtCall {
  sample: string;
  position: number;
  ref: string;
  alt: string;
  /** Share of reads carrying the alternative base, 0 to 1. Null when the file does not say. */
  alleleFraction: number | null;
  depth: number | null;
  filter: string | null;
  /**
   * From the genotype: true for a mixed call (mutserve writes 0/1), false for a single allele (1). Undefined when the
   * file has no genotype; then the allele fraction decides (see contamination.ts).
   */
  heteroplasmic?: boolean;
}

export interface MtCallSet {
  format: 'vcf' | 'mutserve';
  samples: string[];
  calls: MtCall[];
  /** Records on contigs other than the mitochondrial genome. */
  skippedRecords: number;
  contigsSeen: string[];
}

export interface MtVariant extends MtCall {
  label: string;
  loci: string[];
  effects: string[];
  /** False when the file's REF base differs from the rCRS at that position (often a different reference build). */
  refMatchesRcrs: boolean | null;
  notes: string[];
}

const MITO_CONTIGS = new Set(['chrm', 'mt', 'chrmt', 'm', 'nc_012920.1', 'nc_012920', 'rcrs']);
export const isMitoContig = (name: string) => MITO_CONTIGS.has(name.toLowerCase());

const FRACTION_KEYS = ['AF', 'VAF', 'HF'];

function number(value: VcfValue | undefined): number | null {
  const first = Array.isArray(value) ? value[0] : value;
  const parsed = typeof first === 'string' && first.trim() !== '' ? Number(first) : first;
  return typeof parsed === 'number' && Number.isFinite(parsed) ? parsed : null;
}

/** One value per alternative allele. A lone value belongs to the alt when there is only one alt to give it to. */
function pick(value: VcfValue | undefined, altIndex: number, onlyAlt: boolean): number | null {
  if (Array.isArray(value)) return number(value[altIndex] ?? undefined);
  return altIndex === 0 || onlyAlt ? number(value) : null;
}

/**
 * The sample's own allele fraction: FORMAT AF/VAF/HF, else its allele depths (FORMAT AD). INFO is read only when
 * `infoIsSample` (a VCF with at most one sample): in a multi-sample VCF, INFO AF is the cohort's allele frequency and
 * INFO DP the summed depth, not this sample's, and reading them would show a homoplasmic call as heteroplasmic.
 */
function alleleFractionFor(record: VcfRecord, call: Record<string, VcfValue> | undefined, altIndex: number, onlyAlt: boolean, infoIsSample: boolean): number | null {
  if (call) {
    for (const key of FRACTION_KEYS) {
      const fraction = pick(call[key], altIndex, onlyAlt);
      if (fraction !== null) return fraction;
    }
    const depths = call.AD;
    if (Array.isArray(depths)) {
      const counts = depths.map((count) => number(count ?? undefined) ?? 0);
      const total = counts.reduce((sum, count) => sum + count, 0);
      if (total > 0 && counts[altIndex + 1] !== undefined) return counts[altIndex + 1] / total;
    }
  }
  if (infoIsSample) {
    for (const key of FRACTION_KEYS) {
      const fraction = pick(record.info[key], altIndex, onlyAlt);
      if (fraction !== null) return fraction;
    }
  }
  return null;
}

/** Which alternative alleles (0-based) a genotype carries. Null when there is no genotype to read. */
function carriedAlts(genotype: VcfValue | undefined): Set<number> | null {
  if (typeof genotype !== 'string') return null;
  const carried = new Set<number>();
  for (const allele of genotype.split(/[/|]/)) {
    const index = Number(allele);
    if (Number.isInteger(index) && index > 0) carried.add(index - 1);
  }
  return carried;
}

/** The sample's read depth: FORMAT DP, else INFO DP when the file has at most one sample (see alleleFractionFor). */
function depthFor(record: VcfRecord, call: Record<string, VcfValue> | undefined, infoIsSample: boolean): number | null {
  return number(call?.DP) ?? (infoIsSample ? number(record.info.DP) : null);
}

function callsFromRecord(record: VcfRecord, header: VcfHeader): MtCall[] {
  const calls: MtCall[] = [];
  const names = header.samples.length > 0 ? header.samples : [''];
  const infoIsSample = header.samples.length <= 1;
  record.alt.forEach((alt, altIndex) => {
    if (alt.startsWith('<') || alt === '*') return;
    for (const name of names) {
      const call = name ? record.samples[name] : undefined;
      if (name && !call) continue;
      const carried = call ? carriedAlts(call.GT) : null;
      const onlyAlt = record.alt.length === 1 || (carried !== null && carried.size === 1);
      const fraction = alleleFractionFor(record, call, altIndex, onlyAlt, infoIsSample);
      if (carried ? !carried.has(altIndex) : fraction === 0) continue;
      const homozygous = carried !== null && fraction === null && typeof call?.GT === 'string' && !call.GT.includes('0') && !call.GT.includes('.');
      calls.push({
        sample: name,
        position: record.pos,
        ref: record.ref,
        alt,
        alleleFraction: homozygous ? 1 : fraction,
        depth: depthFor(record, call, infoIsSample),
        filter: record.filter ? record.filter.join(';') : null,
        ...(typeof call?.GT === 'string' && /\d/.test(call.GT) ? { heteroplasmic: new Set(call.GT.split(/[/|]/).filter((allele) => allele !== '.')).size > 1 } : {}),
      });
    }
  });
  return calls;
}

function isMutserveHeader(line: string) {
  const columns = line.split('\t').map((column) => column.toLowerCase());
  return columns.includes('pos') && columns.includes('variantlevel') && columns.includes('ref') && columns.includes('variant');
}

/** Reads a VCF (one or many samples) or a mutserve table, keeping only mitochondrial rows. */
export async function readMtCalls(lines: AsyncIterable<string> | Iterable<string>): Promise<MtCallSet> {
  const calls: MtCall[] = [];
  const contigs = new Set<string>();
  let skipped = 0;
  let format: 'vcf' | 'mutserve' | undefined;
  let columns: string[] = [];
  const reader = createVcfReader();
  let lineNumber = 0;

  for await (const line of lines) {
    lineNumber++;
    if (format === undefined) {
      if (!line.trim()) continue;
      if (line.startsWith('##fileformat=VCF') || line.startsWith('#CHROM')) format = 'vcf';
      else if (isMutserveHeader(line)) {
        format = 'mutserve';
        columns = line.split('\t').map((column) => column.trim().toLowerCase());
        continue;
      } else {
        throw new FormatError('This is not a VCF or a mutserve table. The first line should be ##fileformat=VCF… or the mutserve column names (ID, Filter, Pos, Ref, Variant, VariantLevel, …).', lineNumber);
      }
    }

    if (format === 'vcf') {
      if (!line.startsWith('#')) {
        const chrom = line.slice(0, line.indexOf('\t'));
        if (!isMitoContig(chrom)) {
          skipped++;
          if (contigs.size < 8) contigs.add(chrom);
          continue;
        }
      }
      const record = reader.push(line);
      if (record) {
        contigs.add(record.chrom);
        calls.push(...callsFromRecord(record, reader.header));
      }
    } else if (line.trim()) {
      const cells = line.split('\t');
      const at = (name: string) => cells[columns.indexOf(name)]?.trim();
      const position = Number(at('pos'));
      if (!Number.isInteger(position)) throw new FormatError(`Line ${lineNumber}: Pos "${at('pos')}" is not a whole number.`, lineNumber);
      const fraction = Number(at('variantlevel'));
      const depth = Number(at('coverage'));
      calls.push({
        sample: at('id') ?? at('sampleid') ?? '',
        position,
        ref: at('ref') ?? '',
        alt: at('variant') ?? '',
        alleleFraction: Number.isFinite(fraction) && at('variantlevel') !== '' ? fraction : null,
        depth: columns.includes('coverage') && Number.isFinite(depth) && at('coverage') !== '' ? depth : null,
        filter: columns.includes('filter') ? (at('filter') ?? null) : null,
      });
    }
  }

  if (format === undefined) throw new FormatError('The file is empty.', 1);
  const samples = format === 'vcf' ? reader.header.samples : [...new Set(calls.map((call) => call.sample))];
  const contigsSeen = [...contigs];
  if (format === 'vcf' && calls.length === 0 && skipped > 0) {
    throw new FormatError(`No mitochondrial records found. Looked for the contigs chrM, MT and NC_012920.1, but this file has ${contigsSeen.join(', ')}${skipped > contigsSeen.length ? ', …' : ''}.`, 1);
  }
  return { format, samples: samples.length > 0 ? samples : [''], calls, skippedRecords: skipped, contigsSeen };
}

const baseOrNone = (value: string) => (/^[ACGT]$/i.test(value) ? value.toUpperCase() : null);

export function annotateCall(call: MtCall): MtVariant {
  const ref = call.ref.toUpperCase();
  const alt = call.alt.toUpperCase();
  const notes: string[] = [];
  const known = call.position >= 1 && call.position <= RCRS_LENGTH;
  if (!known) notes.push(`Position is outside the ${RCRS_LENGTH} bp reference`);

  let refMatchesRcrs: boolean | null = null;
  if (known && ref && /^[ACGTN]+$/.test(ref)) {
    const expected = [...ref].map((_, i) => refBase(call.position + i) ?? '?').join('');
    refMatchesRcrs = [...ref].every((base, i) => expected[i] === base || expected[i] === 'N' || base === 'N');
    if (!refMatchesRcrs) notes.push(`REF ${ref} is not the rCRS base (${expected})`);
  }
  if (call.position === PLACEHOLDER_POSITION) notes.push('Position 3107 is a placeholder N in the rCRS');

  const label = baseOrNone(ref) && baseOrNone(alt) ? `${ref}${call.position}${alt}` : `${call.position}${ref}>${alt}`;
  const effects = known ? proteinEffects(call.position, ref, alt).map(describeEffect) : [];
  return { ...call, label, loci: known ? locusNames(call.position) : [], effects, refMatchesRcrs, notes };
}

export interface LoadedCalls {
  /** The file name, shown to tell samples apart when two files use the same sample name. */
  source: string;
  set: MtCallSet;
}

/**
 * Puts the samples of several files into one list so any two can be compared. A sample name used by more than one
 * file gets the file name added, for example "sample1 (mother.vcf)". An unnamed sample (a VCF without sample columns)
 * is named after its file.
 */
export function mergeCallSets(files: readonly LoadedCalls[]): { samples: string[]; calls: MtCall[] } {
  const count = new Map<string, number>();
  for (const { set } of files) for (const name of set.samples) count.set(name, (count.get(name) ?? 0) + 1);
  const samples: string[] = [];
  const calls: MtCall[] = [];
  for (const { source, set } of files) {
    const rename = new Map<string, string>();
    for (const name of set.samples) {
      const label = files.length === 1 ? name : name === '' ? source : count.get(name)! > 1 ? `${name} (${source})` : name;
      let unique = label;
      for (let n = 2; samples.includes(unique); n++) unique = `${label} ${n}`;
      rename.set(name, unique);
      samples.push(unique);
    }
    for (const call of set.calls) calls.push(rename.has(call.sample) ? { ...call, sample: rename.get(call.sample)! } : call);
  }
  return { samples, calls };
}
