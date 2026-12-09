import { parseFasta } from '../parse/fasta';
import { parseGenBank } from '../parse/genbank';
import { findMotifApprox } from '../motifs/approxMotif';
import { findCuts, parseEnzymeNames } from '../motifs/digest';
import { cleanSequence } from '../sequence/clean';
import { findOrfs } from '../translate/orfs';

/** Longest sequence the map draws: beyond this the tracks are too dense to read and the page would slow down. */
export const MAX_MAP_LENGTH = 2_000_000;

export type MapItemKind = 'feature' | 'orf' | 'site' | 'motif';

export interface MapItem {
  kind: MapItemKind;
  /** 1-based, inclusive. A cut site has start = end = the base it cuts after. */
  start: number;
  end: number;
  strand: '+' | '-' | null;
  label: string;
  /** GenBank feature type (gene, CDS, …); empty for other kinds. */
  type: string;
  detail: string;
}

export interface SequenceMap {
  name: string;
  length: number;
  items: MapItem[];
}

export interface SequenceMapOptions {
  /** Shortest ORF to show, in amino acids; 0 hides ORFs. */
  minOrfLength: number;
  /** Comma-separated enzyme names; empty for none. */
  enzymes: string;
  /** IUPAC motif to mark on both strands; empty for none. */
  motif: string;
}

const first = (values: string[] | undefined) => values?.[0] ?? '';

function readSequence(text: string): { name: string; sequence: string; features: MapItem[] } {
  const trimmed = text.trimStart();
  if (trimmed.startsWith('LOCUS')) {
    const [record] = parseGenBank(trimmed);
    if (!record) throw new Error('No GenBank record found.');
    // One item per part: a joined feature (exons, or a region across the origin of a circular genome such as the
    // mtDNA D-loop, join(16024..16569,1..576)) is drawn piece by piece, never as one bar over the gap between pieces.
    const features = record.features
      .filter((feature) => feature.type !== 'source')
      .flatMap((feature) => {
        const label = first(feature.qualifiers.gene) || first(feature.qualifiers.locus_tag) || first(feature.qualifiers.product) || feature.type;
        const product = first(feature.qualifiers.product) ? `: ${first(feature.qualifiers.product)}` : '';
        return feature.parts.map(
          (part, i): MapItem => ({
            kind: 'feature',
            start: part.start,
            end: part.end,
            strand: part.strand === -1 ? '-' : '+',
            label,
            type: feature.type,
            detail: `${feature.type} ${feature.location}${product}${feature.parts.length > 1 ? ` (part ${i + 1} of ${feature.parts.length})` : ''}`,
          }),
        );
      });
    return { name: record.id || record.locus, sequence: record.sequence.toUpperCase(), features };
  }
  if (trimmed.startsWith('>')) {
    const [record] = parseFasta(trimmed);
    if (!record) throw new Error('No FASTA record found.');
    return { name: record.id, sequence: cleanSequence(record.sequence), features: [] };
  }
  return { name: 'sequence', sequence: cleanSequence(trimmed), features: [] };
}

/** Everything the map draws for the first record of a GenBank or FASTA input (or a plain sequence). */
export function buildSequenceMap(text: string, options: SequenceMapOptions): SequenceMap {
  const { name, sequence, features } = readSequence(text);
  if (sequence.length === 0) throw new Error('There is no sequence to draw.');
  if (sequence.length > MAX_MAP_LENGTH) {
    throw new Error(`This sequence is ${sequence.length.toLocaleString('en')} bases long; the map draws up to ${MAX_MAP_LENGTH.toLocaleString('en')}. Cut out the region you need first.`);
  }
  const items = [...features];

  if (options.minOrfLength > 0) {
    findOrfs(sequence, { minLength: options.minOrfLength }).forEach((orf, i) => {
      items.push({ kind: 'orf', start: orf.start, end: orf.end, strand: orf.strand, label: `ORF ${i + 1}`, type: '', detail: `${orf.protein.length} aa, frame ${orf.strand}${orf.frame}${orf.hasStop ? '' : ', no stop'}` });
    });
  }

  if (options.enzymes.trim()) {
    for (const enzyme of parseEnzymeNames(options.enzymes)) {
      for (const cut of findCuts(sequence, enzyme, 'linear')) {
        items.push({ kind: 'site', start: cut, end: cut, strand: null, label: enzyme.name, type: '', detail: `${enzyme.name} (${enzyme.site}) cuts after base ${cut}` });
      }
    }
  }

  if (options.motif.trim()) {
    for (const hit of findMotifApprox(sequence, options.motif.trim(), 0, { bothStrands: true })) {
      items.push({ kind: 'motif', start: hit.start, end: hit.end, strand: hit.strand, label: hit.match, type: '', detail: `${options.motif.trim().toUpperCase()} at ${hit.start}–${hit.end} (${hit.strand})` });
    }
  }

  return { name, length: sequence.length, items: items.sort((a, b) => a.start - b.start || a.end - b.end) };
}

/**
 * Lays items out in rows so that none overlap (greedy: each goes in the first row where it fits). `gap` is the
 * minimum space, in bases, between neighbours in a row, so labels have room.
 */
export function packRows(items: readonly MapItem[], gap: number): MapItem[][] {
  const rows: { end: number; items: MapItem[] }[] = [];
  for (const item of [...items].sort((a, b) => a.start - b.start || b.end - a.end)) {
    const row = rows.find((candidate) => candidate.end + gap < item.start);
    if (row) {
      row.items.push(item);
      row.end = item.end;
    } else rows.push({ end: item.end, items: [item] });
  }
  return rows.map((row) => row.items);
}
