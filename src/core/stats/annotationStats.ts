import { FormatError } from '../parse/FormatError';

/**
 * Line-by-line statistics for annotation files (GFF3/GTF, BED) and GenBank, for File Check. Each reader takes one
 * line at a time with its line number, so files of any size stream through, and throws a FormatError at the first
 * line it cannot accept; result() still reports everything read before that.
 */

export type Counts = [name: string, count: number][];

const byCount = (map: Map<string, number>): Counts => [...map].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
const bump = (map: Map<string, number>, key: string, by = 1) => map.set(key, (map.get(key) ?? 0) + by);

const INTEGER = /^\d+$/;

function lengthTracker() {
  let count = 0;
  let total = 0;
  let min = Infinity;
  let max = 0;
  return {
    add(length: number) {
      count++;
      total += length;
      if (length < min) min = length;
      if (length > max) max = length;
    },
    result: () => ({ total, min: count > 0 ? min : 0, max, mean: count > 0 ? total / count : 0 }),
  };
}

export interface AnnotationRow {
  seqid: string;
  start: number;
  end: number;
  type: string;
  strand: string;
  name: string;
}

// ── GFF3 and GTF ──────────────────────────────────────────────────────────────

export interface GffStats {
  dialect: 'gff3' | 'gtf';
  features: number;
  byType: Counts;
  bySequence: Counts;
  strands: Record<'+' | '-' | '.' | '?', number>;
  /** Feature lengths (end − start + 1). */
  length: { total: number; min: number; max: number; mean: number };
  /** The file has a ##FASTA section after the features (not read). */
  embeddedFasta: boolean;
}

const GFF_STRANDS = new Set(['+', '-', '.', '?']);
const GTF_ATTRIBUTE = /^\s*[\w.-]+ "[^"]*"\s*;/;

/** A readable name for a feature: GFF3 Name, else ID; GTF gene_name, else transcript_id, else gene_id. */
function gffName(attributes: string, gtf: boolean): string {
  const keys = gtf ? ['gene_name', 'transcript_id', 'gene_id'] : ['Name', 'ID'];
  for (const key of keys) {
    const match = gtf ? new RegExp(`(?:^|;)\\s*${key} "([^"]*)"`).exec(attributes) : new RegExp(`(?:^|;)\\s*${key}=([^;]*)`).exec(attributes);
    if (!match) continue;
    try {
      return gtf ? match[1] : decodeURIComponent(match[1]);
    } catch {
      return match[1];
    }
  }
  return '';
}

export function createGffStats() {
  const byType = new Map<string, number>();
  const bySequence = new Map<string, number>();
  const strands = { '+': 0, '-': 0, '.': 0, '?': 0 };
  const lengths = lengthTracker();
  let dialect: 'gff3' | 'gtf' | undefined;
  let features = 0;
  let embeddedFasta = false;

  return {
    /** Reads one line; returns the feature it held, if any. */
    pushLine(line: string, lineNumber: number): AnnotationRow | null {
      if (embeddedFasta) return null;
      if (line.startsWith('##gff-version')) dialect ??= 'gff3';
      if (line.startsWith('##FASTA')) {
        embeddedFasta = true;
        return null;
      }
      if (!line.trim() || line.startsWith('#')) return null;
      const columns = line.split('\t');
      if (columns.length < 8 || columns.length > 9) {
        throw new FormatError(`Line ${lineNumber}: a GFF feature needs 9 tab-separated columns, but this has ${columns.length}.`, lineNumber);
      }
      const [seqid, , type, startText, endText, , strand, , attributes = ''] = columns;
      if (!INTEGER.test(startText) || !INTEGER.test(endText)) {
        throw new FormatError(`Line ${lineNumber}: start and end must be whole numbers, but they are "${startText}" and "${endText}".`, lineNumber);
      }
      const start = Number(startText);
      const end = Number(endText);
      if (start < 1 || end < start) throw new FormatError(`Line ${lineNumber}: GFF positions start at 1 and the end cannot come before the start (${start}–${end}).`, lineNumber);
      if (!GFF_STRANDS.has(strand)) throw new FormatError(`Line ${lineNumber}: the strand must be +, -, . or ?, but it is "${strand}".`, lineNumber);
      dialect ??= GTF_ATTRIBUTE.test(attributes) ? 'gtf' : 'gff3';
      features++;
      bump(byType, type);
      bump(bySequence, seqid);
      strands[strand as keyof typeof strands]++;
      lengths.add(end - start + 1);
      return { seqid, start, end, type, strand, name: gffName(attributes, dialect === 'gtf') };
    },
    result(): GffStats {
      return { dialect: dialect ?? 'gff3', features, byType: byCount(byType), bySequence: byCount(bySequence), strands: { ...strands }, length: lengths.result(), embeddedFasta };
    },
  };
}

// ── BED ───────────────────────────────────────────────────────────────────────

export interface BedStats {
  intervals: number;
  byChromosome: Counts;
  /** Sum of interval lengths (end − start; BED is 0-based and half-open). Overlaps count twice. */
  length: { total: number; min: number; max: number; mean: number };
  strands: Record<'+' | '-' | '.' | 'none', number>;
  /** Fewest and most columns seen (BED3 to BED12). */
  columns: { min: number; max: number };
}

const isBedHeader = (line: string) => !line.trim() || line.startsWith('#') || line.startsWith('track') || line.startsWith('browser');

export function createBedStats() {
  const byChromosome = new Map<string, number>();
  const strands = { '+': 0, '-': 0, '.': 0, none: 0 };
  const lengths = lengthTracker();
  let intervals = 0;
  let minColumns = Infinity;
  let maxColumns = 0;

  return {
    pushLine(line: string, lineNumber: number): AnnotationRow | null {
      if (isBedHeader(line)) return null;
      const columns = line.includes('\t') ? line.split('\t') : line.trim().split(/\s+/);
      if (columns.length < 3) throw new FormatError(`Line ${lineNumber}: a BED line needs at least 3 columns (chromosome, start, end), but this has ${columns.length}.`, lineNumber);
      const [chrom, startText, endText, name = '', , strand] = columns;
      if (!INTEGER.test(startText) || !INTEGER.test(endText)) {
        throw new FormatError(`Line ${lineNumber}: start and end must be whole numbers, but they are "${startText}" and "${endText}".`, lineNumber);
      }
      const start = Number(startText);
      const end = Number(endText);
      if (end < start) throw new FormatError(`Line ${lineNumber}: the end (${end}) comes before the start (${start}).`, lineNumber);
      if (strand !== undefined && !['+', '-', '.'].includes(strand)) throw new FormatError(`Line ${lineNumber}: the strand (column 6) must be +, - or ., but it is "${strand}".`, lineNumber);
      intervals++;
      bump(byChromosome, chrom);
      lengths.add(end - start);
      if (strand === undefined) strands.none++;
      else strands[strand as '+' | '-' | '.']++;
      minColumns = Math.min(minColumns, columns.length);
      maxColumns = Math.max(maxColumns, columns.length);
      return { seqid: chrom, start, end, type: '', strand: strand ?? '', name };
    },
    result(): BedStats {
      return { intervals, byChromosome: byCount(byChromosome), length: lengths.result(), strands: { ...strands }, columns: { min: intervals > 0 ? minColumns : 0, max: maxColumns } };
    },
  };
}

// ── GenBank ───────────────────────────────────────────────────────────────────

export interface GenBankRecordSummary {
  name: string;
  /** Length from the LOCUS line. */
  declaredLength: number;
  /** Bases counted in ORIGIN, or null when the record has no sequence (a CONTIG record, for example). */
  sequenceLength: number | null;
  molecule: string;
  definition: string;
  features: number;
  /** The start of the sequence, for previews. */
  start: string;
}

export interface GenBankStats {
  records: number;
  /** Sum of LOCUS lengths. */
  totalLength: number;
  length: { total: number; min: number; max: number; mean: number };
  byMolecule: Counts;
  organisms: Counts;
  features: number;
  featuresByType: Counts;
  /** Records whose ORIGIN length differs from the LOCUS length (first 10). */
  lengthMismatches: { name: string; declared: number; actual: number }[];
  withoutSequence: number;
}

const PREVIEW_BASES = 120;

export function createGenBankStats() {
  const byMolecule = new Map<string, number>();
  const organisms = new Map<string, number>();
  const featuresByType = new Map<string, number>();
  const lengths = lengthTracker();
  const mismatches: GenBankStats['lengthMismatches'] = [];
  let records = 0;
  let features = 0;
  let withoutSequence = 0;
  let current: GenBankRecordSummary | null = null;
  let section: 'header' | 'features' | 'origin' | 'other' = 'header';
  let inDefinition = false;

  function finish(): GenBankRecordSummary | null {
    const done = current;
    if (!done) return null;
    records++;
    lengths.add(done.declaredLength);
    bump(byMolecule, done.molecule);
    if (done.sequenceLength === null) withoutSequence++;
    else if (done.sequenceLength !== done.declaredLength && mismatches.length < 10) {
      mismatches.push({ name: done.name, declared: done.declaredLength, actual: done.sequenceLength });
    }
    current = null;
    return done;
  }

  return {
    /** Reads one line; returns a record when its "//" ends it. */
    pushLine(line: string, lineNumber: number): GenBankRecordSummary | null {
      if (line.startsWith('LOCUS')) {
        const previous = current ? finish() : null;
        const tokens = line.slice(5).trim().split(/\s+/);
        const unit = tokens.findIndex((token) => token === 'bp' || token === 'aa');
        if (unit < 1 || !INTEGER.test(tokens[unit - 1])) throw new FormatError(`Line ${lineNumber}: the LOCUS line should give a length such as "16569 bp".`, lineNumber);
        current = {
          name: tokens[0],
          declaredLength: Number(tokens[unit - 1]),
          sequenceLength: null,
          molecule: tokens[unit] === 'aa' ? 'protein' : (tokens[unit + 1] ?? 'DNA').replace(/^(ss-|ds-|ms-)/, ''),
          definition: '',
          features: 0,
          start: '',
        };
        section = 'header';
        return previous;
      }
      if (!current) {
        if (!line.trim()) return null;
        throw new FormatError(`Line ${lineNumber}: a GenBank record must start with a LOCUS line.`, lineNumber);
      }
      if (line.startsWith('//')) return finish();
      const topLevel = /^[A-Z]/.test(line);
      if (topLevel) {
        inDefinition = line.startsWith('DEFINITION');
        if (inDefinition) current.definition = line.slice(12).trim();
        section = line.startsWith('FEATURES') ? 'features' : line.startsWith('ORIGIN') ? 'origin' : line.startsWith('CONTIG') ? 'other' : 'header';
        if (section === 'origin') current.sequenceLength = 0;
        return null;
      }
      if (section === 'header') {
        if (inDefinition && line.startsWith('            ')) current.definition += ` ${line.trim()}`;
        else inDefinition = false;
        if (line.startsWith('  ORGANISM')) bump(organisms, line.slice(12).trim());
      } else if (section === 'features') {
        const key = /^ {5}(\S+)/.exec(line);
        if (key) {
          features++;
          current.features++;
          bump(featuresByType, key[1]);
        }
      } else if (section === 'origin') {
        const bases = line.replace(/[\s\d]/g, '');
        current.sequenceLength = (current.sequenceLength ?? 0) + bases.length;
        if (current.start.length < PREVIEW_BASES) current.start = (current.start + bases).slice(0, PREVIEW_BASES);
      }
      return null;
    },
    /** Ends the file: a last record without "//" still counts. */
    end(): GenBankRecordSummary | null {
      return finish();
    },
    result(): GenBankStats {
      const length = lengths.result();
      return {
        records,
        totalLength: length.total,
        length,
        byMolecule: byCount(byMolecule),
        organisms: byCount(organisms),
        features,
        featuresByType: byCount(featuresByType),
        lengthMismatches: [...mismatches],
        withoutSequence,
      };
    },
  };
}
