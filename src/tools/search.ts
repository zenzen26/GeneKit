import { TOOL_INFOS } from './catalog';

export interface Entry {
  id: string;
  name: string;
  description: string;
  href: string;
  group: string;
}

export const PAGE_ENTRIES: readonly Entry[] = [
  { id: 'file-check', name: 'File Check', description: 'Statistics, quality and a preview for FASTQ, FASTA, VCF, GenBank, GFF/GTF and BED files of any size, plain or gzipped (.gz).', href: '#/file-check', group: 'More' },
  { id: 'viewer', name: 'Sequence Map', description: 'Draw a sequence as a linear map with its GenBank features, open reading frames, restriction cut sites and a motif.', href: '#/viewer', group: 'More' },
  { id: 'workflows', name: 'Workflows', description: 'Chain several tools in a row, from presets such as clean, reverse-complement, translate, or build your own and share it as a link.', href: '#/workflows', group: 'More' },
  { id: 'mtdna', name: 'Heteroplasmy Map', description: 'Plot mitochondrial variants from a VCF or mutserve file on a circular mtDNA map, coloured by allele fraction, with gene and protein effect.', href: '#/mtdna', group: 'Mitochondria' },
  { id: 'codons', name: 'Codon Lookup', description: 'Look up what a codon codes for, with codon tables for the standard, mitochondrial, bacterial and other NCBI genetic codes.', href: '#/codons', group: 'Lookup Tables' },
  { id: 'settings', name: 'Settings', description: 'See and clear the files kept in this browser to pick again, the last five loaded.', href: '#/settings', group: 'Settings' },
  { id: 'amino-acids', name: 'Amino Acid Lookup', description: 'Find the codons for an amino acid by name, three-letter or one-letter code, for the standard, mitochondrial, bacterial and other NCBI genetic codes.', href: '#/amino-acids', group: 'Lookup Tables' },
];

export const ENTRIES: readonly Entry[] = [
  ...TOOL_INFOS.map((tool) => ({ id: tool.id, name: tool.name, description: tool.description, href: `#/tools/${tool.id}`, group: tool.category })),
  ...PAGE_ENTRIES,
];

function score(entry: Entry, terms: readonly string[]): number {
  const name = entry.name.toLowerCase();
  const labels = `${entry.group} ${entry.id.replaceAll('-', ' ')}`.toLowerCase();
  const description = entry.description.toLowerCase();
  let total = 0;
  for (const term of terms) {
    if (name.startsWith(term)) total += 4;
    else if (name.includes(term)) total += 3;
    else if (labels.includes(term)) total += 2;
    else if (description.includes(term)) total += 1;
    else return 0;
  }
  return total;
}

export function searchEntries(entries: readonly Entry[], query: string): Entry[] {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (terms.length === 0) return [...entries];
  return entries
    .map((entry, index) => ({ entry, index, points: score(entry, terms) }))
    .filter(({ points }) => points > 0)
    .sort((a, b) => b.points - a.points || a.index - b.index)
    .map(({ entry }) => entry);
}
