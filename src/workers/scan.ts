import { FormatError } from '../core/parse/FormatError';
import { createFastqReader } from '../core/parse/fastq';
import { openLines, type Progress } from '../core/parse/openLines';
import { createFastaStats, type FastaStats } from '../core/stats/fastaStats';
import { createFastqStats, type FastqStats } from '../core/stats/fastqStats';
import { createVcfReader, type VcfRecord } from '../core/parse/vcf';
import { recordType } from '../core/variants/classify';
import { createVcfSummary, type VcfSummary } from '../core/variants/summary';
import { errorMessage } from '../lib/errorMessage';
import { createBedStats, createGenBankStats, createGffStats, type AnnotationRow, type BedStats, type GenBankStats, type GffStats } from '../core/stats/annotationStats';

export interface ScanProblem {
  message: string;
  line?: number;
}

interface Common {
  gzip: boolean;
  fileBytes: number;
  error?: ScanProblem;
}

export interface VcfStats extends VcfSummary {
  samples: string[];
}

export type StatsOutcome =
  | ({ kind: 'fastq'; stats: FastqStats } & Common)
  | ({ kind: 'fasta'; stats: FastaStats } & Common)
  | ({ kind: 'vcf'; stats: VcfStats } & Common)
  | ({ kind: 'genbank'; stats: GenBankStats } & Common)
  | ({ kind: 'gff'; stats: GffStats } & Common)
  | ({ kind: 'bed'; stats: BedStats } & Common)
  | ({ kind: 'unknown' } & Common);

export interface PreviewRecord {
  id: string;
  length: number;
  sequence: string;
  quality?: string;
}

export interface VariantRow {
  chrom: string;
  pos: number;
  ref: string;
  alt: string;
  qual: number | null;
  filter: string;
  type: string;
}

type Kind = 'fastq' | 'fasta' | 'vcf' | 'genbank' | 'gff' | 'bed' | 'unknown';

export interface PreviewOutcome extends Common {
  kind: Kind;
  truncated: boolean;
  records: PreviewRecord[];
  variants: VariantRow[];
  samples: string[];
  /** GFF and BED: the first features or intervals. */
  features: AnnotationRow[];
}


const PREVIEW_SEQUENCE_CHARS = 120;
const PREVIEW_MAX_CHARS = 10_000_000;
const MAX_ALLELE_CHARS = 60;

const clip = (text: string) => (text.length > MAX_ALLELE_CHARS ? `${text.slice(0, MAX_ALLELE_CHARS - 1)}…` : text);

function toRow(record: VcfRecord): VariantRow {
  return {
    chrom: record.chrom,
    pos: record.pos,
    ref: clip(record.ref),
    alt: clip(record.alt.join(',') || '.'),
    qual: record.qual,
    filter: record.filter?.join(';') ?? '.',
    type: recordType(record),
  };
}

async function* chain<T>(first: readonly T[], rest: AsyncIterator<T>): AsyncGenerator<T> {
  yield* first;
  try {
    for (;;) {
      const next = await rest.next();
      if (next.done) return;
      yield next.value;
    }
  } finally {
    await rest.return?.();
  }
}

/** Comment lines (#) read before giving up on finding a GFF or BED data line. */
const MAX_HEADER_LINES = 500;
const INTEGER = /^\d+$/;

/** What a first meaningful line says the file is, or 'comment' to keep looking. */
function classify(line: string): Kind | 'comment' {
  if (line.startsWith('@')) return 'fastq';
  if (line.startsWith('>')) return 'fasta';
  if (line.startsWith('##fileformat=VCF') || line.startsWith('#CHROM')) return 'vcf';
  if (line.startsWith('LOCUS')) return 'genbank';
  if (line.startsWith('##gff-version')) return 'gff';
  if (line.startsWith('track') || line.startsWith('browser')) return 'bed';
  if (line.startsWith('#')) return 'comment';
  const tabs = line.split('\t');
  if (tabs.length >= 8 && INTEGER.test(tabs[3]) && INTEGER.test(tabs[4])) return 'gff';
  const columns = tabs.length >= 3 ? tabs : line.trim().split(/\s+/);
  if (columns.length >= 3 && INTEGER.test(columns[1]) && INTEGER.test(columns[2])) return 'bed';
  return 'unknown';
}

/** Reads ahead to the first line that shows the format, then replays everything read. */
async function detect(lines: AsyncGenerator<string>) {
  const iterator = lines[Symbol.asyncIterator]();
  const seen: string[] = [];
  for (;;) {
    const next = await iterator.next();
    if (next.done) return { kind: 'unknown' as Kind, lines: chain(seen, iterator) };
    seen.push(next.value);
    if (!next.value.trim()) continue;
    const kind = classify(next.value);
    if (kind === 'comment' && seen.length < MAX_HEADER_LINES) continue;
    return { kind: kind === 'comment' ? 'unknown' : kind, lines: chain(seen, iterator) };
  }
}

function describeProblem(error: unknown, gzip: boolean): ScanProblem {
  if (error instanceof FormatError) return { message: error.message, line: error.line };
  const detail = errorMessage(error);
  return {
    message: gzip
      ? `The gzip data could not be read (${detail}). The file may be corrupted or cut short.`
      : `The file could not be read (${detail}).`,
  };
}

const NOT_SEQUENCE = {
  message:
    'This does not look like FASTA (starting with ">"), FASTQ ("@"), VCF ("##fileformat=VCF"), GenBank ("LOCUS"), GFF (9 tab-separated columns) or BED (chromosome, start, end).',
};

type LineReader<Row> = { pushLine(line: string, lineNumber: number): Row | null; end?(): Row | null };

/**
 * Feeds numbered lines to a reader. With `preview`, collects the rows it returns and stops after that many;
 * without, reads to the end and keeps no rows (statistics only, so memory stays flat).
 */
async function readNumbered<Row>(lines: AsyncIterable<string>, reader: LineReader<Row>, gzip: boolean, preview?: number) {
  const rows: Row[] = [];
  let lineNumber = 0;
  let problem: ScanProblem | undefined;
  let truncated = false;
  try {
    for await (const line of lines) {
      const row = reader.pushLine(line, ++lineNumber);
      if (row && preview !== undefined && rows.push(row) >= preview) {
        truncated = true;
        break;
      }
    }
    if (!truncated) {
      const last = reader.end?.();
      if (last && preview !== undefined && rows.length < preview) rows.push(last);
    }
  } catch (error) {
    problem = describeProblem(error, gzip);
  }
  return { rows, problem, truncated };
}

export async function scanStats(file: Blob, onProgress?: Progress): Promise<StatsOutcome> {
  const { gzip, lines: raw, finish } = await openLines(file, onProgress);
  const common = { gzip, fileBytes: file.size };
  try {
    let detected: Awaited<ReturnType<typeof detect>>;
    try {
      detected = await detect(raw);
    } catch (error) {
      return { kind: 'unknown', ...common, error: describeProblem(error, gzip) };
    }
    const { kind, lines } = detected;
    if (kind === 'unknown') return { kind, ...common, error: NOT_SEQUENCE };

    if (kind === 'vcf') {
      const reader = createVcfReader();
      const summary = createVcfSummary();
      let problem: ScanProblem | undefined;
      try {
        for await (const line of lines) {
          const record = reader.push(line);
          if (record) summary.add(record);
        }
      } catch (error) {
        problem = describeProblem(error, gzip);
      }
      finish();
      return { kind, stats: { ...summary.result(), samples: reader.header.samples }, ...common, error: problem };
    }

    if (kind === 'genbank') {
      const reader = createGenBankStats();
      const { problem } = await readNumbered(lines, reader, gzip);
      finish();
      return { kind, stats: reader.result(), ...common, error: problem };
    }
    if (kind === 'gff') {
      const reader = createGffStats();
      const { problem } = await readNumbered(lines, reader, gzip);
      finish();
      return { kind, stats: reader.result(), ...common, error: problem };
    }
    if (kind === 'bed') {
      const reader = createBedStats();
      const { problem } = await readNumbered(lines, reader, gzip);
      finish();
      return { kind, stats: reader.result(), ...common, error: problem };
    }

    if (kind === 'fasta') {
      const stats = createFastaStats();
      let problem: ScanProblem | undefined;
      try {
        for await (const line of lines) stats.pushLine(line);
      } catch (error) {
        problem = describeProblem(error, gzip);
      }
      finish();
      return { kind, stats: stats.result(), ...common, error: problem };
    }

    const stats = createFastqStats();
    const reader = createFastqReader();
    let problem: ScanProblem | undefined;
    try {
      for await (const line of lines) {
        const record = reader.push(line);
        if (record) stats.add(record);
      }
      reader.end();
    } catch (error) {
      problem = describeProblem(error, gzip);
    }
    finish();
    return { kind, stats: stats.result(), ...common, error: problem };
  } finally {
    await raw.return(undefined);
  }
}

export async function previewFile(file: Blob, count: number): Promise<PreviewOutcome> {
  const { gzip, lines: raw } = await openLines(file);
  const common = { gzip, fileBytes: file.size };
  const records: PreviewRecord[] = [];
  let truncated = false;
  let problem: ScanProblem | undefined;

  try {
    let detected: Awaited<ReturnType<typeof detect>>;
    try {
      detected = await detect(raw);
    } catch (error) {
      return { kind: 'unknown', records, variants: [], samples: [], features: [], truncated, ...common, error: describeProblem(error, gzip) };
    }
    const { kind, lines } = detected;
    if (kind === 'unknown') return { kind, records, variants: [], samples: [], features: [], truncated, ...common, error: NOT_SEQUENCE };

    if (kind === 'gff' || kind === 'bed') {
      const read = await readNumbered(lines, kind === 'gff' ? createGffStats() : createBedStats(), gzip, count);
      return { kind, records, variants: [], samples: [], features: read.rows, truncated: read.truncated, ...common, error: read.problem };
    }

    if (kind === 'genbank') {
      const read = await readNumbered(lines, createGenBankStats(), gzip, count);
      const rows = read.rows.map((record) => ({ id: record.name, length: record.declaredLength, sequence: record.start }));
      return { kind, records: rows, variants: [], samples: [], features: [], truncated: read.truncated, ...common, error: read.problem };
    }

    if (kind === 'vcf') {
      const reader = createVcfReader();
      const variants: VariantRow[] = [];
      try {
        for await (const line of lines) {
          const record = reader.push(line);
          if (!record) continue;
          variants.push(toRow(record));
          if (variants.length >= count) {
            truncated = true;
            break;
          }
        }
      } catch (error) {
        problem = describeProblem(error, gzip);
      }
      return { kind, records, variants, samples: reader.header.samples, features: [], truncated, ...common, error: problem };
    }

    try {
      if (kind === 'fastq') {
        const reader = createFastqReader();
        for await (const line of lines) {
          const record = reader.push(line);
          if (!record) continue;
          records.push({ id: record.id, length: record.sequence.length, sequence: record.sequence.slice(0, PREVIEW_SEQUENCE_CHARS), quality: record.quality.slice(0, PREVIEW_SEQUENCE_CHARS) });
          if (records.length >= count) {
            truncated = true;
            break;
          }
        }
      } else {
        let consumed = 0;
        let open: { id: string; sequence: string; length: number } | undefined;
        const flush = () => open && records.push({ ...open, sequence: open.sequence.slice(0, PREVIEW_SEQUENCE_CHARS) });
        for await (const line of lines) {
          consumed += line.length;
          if (line.startsWith('>')) {
            flush();
            if (records.length >= count) {
              open = undefined;
              truncated = true;
              break;
            }
            open = { id: line.slice(1).trim().split(/\s+/, 1)[0], sequence: '', length: 0 };
          } else if (open) {
            const text = line.trim();
            open.length += text.length;
            if (open.sequence.length < PREVIEW_SEQUENCE_CHARS) open.sequence += text;
          }
          if (consumed > PREVIEW_MAX_CHARS) {
            truncated = true;
            break;
          }
        }
        if (open) flush();
      }
    } catch (error) {
      problem = describeProblem(error, gzip);
    }
    return { kind, records, variants: [], samples: [], features: [], truncated, ...common, error: problem };
  } finally {
    await raw.return(undefined);
  }
}
