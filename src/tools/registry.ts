import { buildTreeTool } from './build-tree';
import { cleanSequenceTool } from './clean-sequence';
import { consensusProfileTool } from './consensus-profile';
import { distanceMatrixTool } from './distance-matrix';
import { findMotifTool } from './find-motif';
import { genbankConvertTool } from './genbank-convert';
import { hammingDistanceTool } from './hamming-distance';
import { hardyWeinbergTool } from './hardy-weinberg';
import { kmerCountsTool } from './kmer-counts';
import { meltingTempTool } from './melting-temp';
import { newickInfoTool } from './newick-info';
import { orfFinderTool } from './orf-finder';
import { pairwiseAlignmentTool } from './pairwise-alignment';
import { primerCheckTool } from './primer-check';
import { proteinMassTool } from './protein-mass';
import { restrictionSitesTool } from './restriction-sites';
import { reverseComplementTool } from './reverse-complement';
import { reversePalindromesTool } from './reverse-palindromes';
import { sequenceInfoTool } from './sequence-info';
import { sixFrameTool } from './six-frame';
import { spliceIntronsTool } from './splice-introns';
import { transcribeTool } from './transcribe';
import { tsTvTool } from './ts-tv';
import { vcfViewerTool } from './vcf-viewer';
import { translateTool } from './translate';
import type { Category, Tool } from './types';

export const TOOLS: readonly Tool[] = [
  cleanSequenceTool,
  sequenceInfoTool,
  reverseComplementTool,
  transcribeTool,
  translateTool,
  sixFrameTool,
  orfFinderTool,
  spliceIntronsTool,
  proteinMassTool,
  findMotifTool,
  reversePalindromesTool,
  restrictionSitesTool,
  kmerCountsTool,
  pairwiseAlignmentTool,
  hammingDistanceTool,
  tsTvTool,
  consensusProfileTool,
  meltingTempTool,
  primerCheckTool,
  distanceMatrixTool,
  buildTreeTool,
  newickInfoTool,
  hardyWeinbergTool,
  vcfViewerTool,
  genbankConvertTool,
];

export const CATEGORIES: readonly Category[] = ['Sequence', 'Central Dogma', 'Motifs', 'Alignment', 'Primers', 'Phylogeny', 'Genetics', 'Formats'];

const byId = new Map(TOOLS.map((tool) => [tool.id, tool]));

export const getTool = (id: string): Tool | undefined => byId.get(id);
