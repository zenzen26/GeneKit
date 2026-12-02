import type { Recipe } from './runner';

export const PRESETS: readonly Recipe[] = [
  {
    id: 'clean-reverse-translate',
    name: 'Clean, Reverse-Complement, Translate',
    description: 'Tidy a pasted sequence, flip to the opposite strand, then read it as protein.',
    steps: [{ toolId: 'clean-sequence' }, { toolId: 'reverse-complement' }, { toolId: 'translate' }],
  },
  {
    id: 'clean-transcribe-translate',
    name: 'Clean, Transcribe, Translate',
    description: 'Follow the central dogma: DNA to RNA to protein.',
    steps: [{ toolId: 'clean-sequence' }, { toolId: 'transcribe' }, { toolId: 'translate' }],
  },
  {
    id: 'splice-translate',
    name: 'Splice Introns, Translate',
    description: 'Remove the introns from a gene, then read the exons as protein.',
    steps: [{ toolId: 'splice-introns' }, { toolId: 'translate' }],
  },
  {
    id: 'clean-orfs-mass',
    name: 'Clean, Find ORFs, Protein Mass',
    description: 'Find the open reading frames in a sequence, then weigh each protein.',
    steps: [{ toolId: 'clean-sequence' }, { toolId: 'orf-finder' }, { toolId: 'protein-mass' }],
  },
  {
    id: 'build-tree-describe',
    name: 'Build Tree, Describe It',
    description: 'Build a tree from an alignment, then list its leaves and the distances between them.',
    steps: [{ toolId: 'build-tree' }, { toolId: 'newick-info' }],
  },
  {
    id: 'clean-summarise',
    name: 'Clean and Summarise',
    description: 'Tidy a sequence, then get its type, length, GC content and composition.',
    steps: [{ toolId: 'clean-sequence' }, { toolId: 'sequence-info' }],
  },
];
