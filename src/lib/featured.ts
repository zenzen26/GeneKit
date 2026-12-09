/** The pages shown first, in the sidebar's Featured group and at the top of the home page. */
export interface FeaturedItem {
  href: string;
  name: string;
  description: string;
}

export const FEATURED: readonly FeaturedItem[] = [
  {
    href: '#/mtdna',
    name: 'Heteroplasmy Map',
    description: 'Mitochondrial variants on a circular map: heteroplasmy levels, gene effects, two-sample comparison and haplogroups.',
  },
  {
    href: '#/file-check',
    name: 'File Check',
    description: 'Statistics and a preview for FASTQ, FASTA, VCF, GenBank, GFF and BED files of any size, without uploading them.',
  },
  {
    href: '#/viewer',
    name: 'Sequence Map',
    description: 'A GenBank record or any sequence drawn as a map: features, ORFs, cut sites and motif hits on one ruler.',
  },
  {
    href: '#/tools/in-silico-pcr',
    name: 'In-silico PCR',
    description: 'Where a primer pair binds a template, the products it would make, and checks for primer dimers and hairpins.',
  },
  {
    href: '#/tools/virtual-digest',
    name: 'Virtual Digest',
    description: 'Cut linear or circular DNA with any of 98 enzymes, Golden Gate (Type IIS) included, and see the fragment sizes.',
  },
  {
    href: '#/workflows/custom',
    name: 'Build a Workflow',
    description: 'Chain tools step by step and share the workflow as a link.',
  },
];

/** Whether a featured link is the page the reader is on (`section` and `id` from the hash route). */
export function isFeaturedActive(item: FeaturedItem, section: string | undefined, id: string | undefined): boolean {
  const [, itemSection, itemId] = item.href.split('/');
  return section === itemSection && (itemId === undefined || id === itemId);
}
