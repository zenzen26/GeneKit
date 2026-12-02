import { FormatError } from '../core/parse/FormatError';
import { createFastqReader } from '../core/parse/fastq';
import { iterateStream, streamLines } from '../core/parse/lines';
import { createFastaStats, type FastaStats } from '../core/stats/fastaStats';
import { createFastqStats, type FastqStats } from '../core/stats/fastqStats';
import { createVcfReader, type VcfRecord } from '../core/parse/vcf';
import { recordType } from '../core/variants/classify';
import { createVcfSummary, type VcfSummary } from '../core/variants/summary';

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

type Kind = 'fastq' | 'fasta' | 'vcf' | 'unknown';

export interface PreviewOutcome extends Common {
  kind: Kind;
  truncated: boolean;
  records: PreviewRecord[];
  variants: VariantRow[];
  samples: string[];
}

export type Progress = (bytesRead: number, totalBytes: number) => void;

const PROGRESS_INTERVAL_MS = 100;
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

async function openLines(file: Blob, onProgress?: Progress) {
  const magic = new Uint8Array(await file.slice(0, 2).arrayBuffer());
  const gzip = magic[0] === 0x1f && magic[1] === 0x8b;

  let bytesRead = 0;
  let lastReport = 0;
  const counter = new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      bytesRead += chunk.byteLength;
      const now = performance.now();
      if (onProgress && now - lastReport >= PROGRESS_INTERVAL_MS) {
        lastReport = now;
        onProgress(bytesRead, file.size);
      }
      controller.enqueue(chunk);
    },
  });

  let bytes: ReadableStream<Uint8Array> = file.stream().pipeThrough(counter);
  if (gzip) bytes = bytes.pipeThrough(new DecompressionStream('gzip') as unknown as TransformStream<Uint8Array, Uint8Array>);
  const text = bytes.pipeThrough(new TextDecoderStream() as unknown as TransformStream<Uint8Array, string>);
  return { gzip, lines: streamLines(iterateStream(text)), finish: () => onProgress?.(file.size, file.size) };
}

async function* chain<T>(first: T, rest: AsyncIterator<T>): AsyncGenerator<T> {
  yield first;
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

async function detect(lines: AsyncGenerator<string>) {
  const iterator = lines[Symbol.asyncIterator]();
  for (;;) {
    const next = await iterator.next();
    if (next.done) return { kind: 'unknown' as Kind, lines: (async function* (): AsyncGenerator<string> {})() };
    const first = next.value;
    if (!first.trim()) continue;
    const isVcf = first.startsWith('##fileformat=VCF') || first.startsWith('#CHROM');
    const kind: Kind = first.startsWith('@') ? 'fastq' : first.startsWith('>') ? 'fasta' : isVcf ? 'vcf' : 'unknown';
    return { kind, lines: chain(first, iterator) };
  }
}

function describeProblem(error: unknown, gzip: boolean): ScanProblem {
  if (error instanceof FormatError) return { message: error.message, line: error.line };
  const detail = error instanceof Error ? error.message : String(error);
  return {
    message: gzip
      ? `The gzip data could not be read (${detail}). The file may be corrupted or cut short.`
      : `The file could not be read (${detail}).`,
  };
}

const NOT_SEQUENCE = {
  message: 'This does not look like FASTA (starting with ">"), FASTQ (starting with "@") or VCF (starting with "##fileformat=VCF").',
};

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
      return { kind: 'unknown', records, variants: [], samples: [], truncated, ...common, error: describeProblem(error, gzip) };
    }
    const { kind, lines } = detected;
    if (kind === 'unknown') return { kind, records, variants: [], samples: [], truncated, ...common, error: NOT_SEQUENCE };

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
      return { kind, records, variants, samples: reader.header.samples, truncated, ...common, error: problem };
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
    return { kind, records, variants: [], samples: [], truncated, ...common, error: problem };
  } finally {
    await raw.return(undefined);
  }
}
