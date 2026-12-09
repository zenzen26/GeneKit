import type { Category, ToolInfo, Tool } from './types';
import { cleanSequenceTool } from './clean-sequence';
import { sequenceInfoTool } from './sequence-info';
import { gcWindowTool } from './gc-window';
import { filterRecordsTool } from './filter-records';
import { reverseComplementTool } from './reverse-complement';
import { transcribeTool } from './transcribe';
import { translateTool } from './translate';
import { reverseTranslateTool } from './reverse-translate';
import { sixFrameTool } from './six-frame';
import { orfFinderTool } from './orf-finder';
import { codonUsageTool } from './codon-usage';
import { spliceIntronsTool } from './splice-introns';
import { proteinMassTool } from './protein-mass';
import { proteinParamsTool } from './protein-params';
import { findMotifTool } from './find-motif';
import { reversePalindromesTool } from './reverse-palindromes';
import { restrictionSitesTool } from './restriction-sites';
import { virtualDigestTool } from './virtual-digest';
import { kmerCountsTool } from './kmer-counts';
import { pairwiseAlignmentTool } from './pairwise-alignment';
import { hammingDistanceTool } from './hamming-distance';
import { tsTvTool } from './ts-tv';
import { consensusProfileTool } from './consensus-profile';
import { meltingTempTool } from './melting-temp';
import { primerCheckTool } from './primer-check';
import { inSilicoPcrTool } from './in-silico-pcr';
import { distanceMatrixTool } from './distance-matrix';
import { buildTreeTool } from './build-tree';
import { newickInfoTool } from './newick-info';
import { hardyWeinbergTool } from './hardy-weinberg';
import { hweTestTool } from './hwe-test';
import { vcfViewerTool } from './vcf-viewer';
import { genbankConvertTool } from './genbank-convert';

/** Every tool's name, description and options, without its code. The menus, search and forms use this. */
export const TOOL_INFOS: readonly ToolInfo[] = [
  cleanSequenceTool,
  sequenceInfoTool,
  gcWindowTool,
  filterRecordsTool,
  reverseComplementTool,
  transcribeTool,
  translateTool,
  reverseTranslateTool,
  sixFrameTool,
  orfFinderTool,
  codonUsageTool,
  spliceIntronsTool,
  proteinMassTool,
  proteinParamsTool,
  findMotifTool,
  reversePalindromesTool,
  restrictionSitesTool,
  virtualDigestTool,
  kmerCountsTool,
  pairwiseAlignmentTool,
  hammingDistanceTool,
  tsTvTool,
  consensusProfileTool,
  meltingTempTool,
  primerCheckTool,
  inSilicoPcrTool,
  distanceMatrixTool,
  buildTreeTool,
  newickInfoTool,
  hardyWeinbergTool,
  hweTestTool,
  vcfViewerTool,
  genbankConvertTool,
];

export const CATEGORIES: readonly Category[] = ['Sequence', 'Central Dogma', 'Motifs', 'Alignment', 'Primers', 'Phylogeny', 'Genetics', 'Formats'];

const byId = new Map(TOOL_INFOS.map((tool) => [tool.id, tool]));

export const getToolInfo = (id: string): ToolInfo | undefined => byId.get(id);

/** Downloads a tool's code the first time it is needed. */
export async function loadTool(tool: ToolInfo): Promise<Tool> {
  const { run, runBatch, startStream } = await tool.load();
  return { ...tool, run, runBatch, startStream };
}
