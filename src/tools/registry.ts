/**
 * Every tool with its code, loaded up front. For the background worker and the tests; the pages use catalog.ts
 * so they download a tool's code only when it runs.
 */
import { TOOL_INFOS } from './catalog';
import type { Tool, ToolRun } from './types';
import { run as cleanSequence } from './clean-sequence.run';
import { run as sequenceInfo } from './sequence-info.run';
import { run as reverseComplement } from './reverse-complement.run';
import { run as transcribe } from './transcribe.run';
import { run as translate } from './translate.run';
import { run as sixFrame } from './six-frame.run';
import { run as orfFinder } from './orf-finder.run';
import { run as spliceIntrons } from './splice-introns.run';
import { run as proteinMass } from './protein-mass.run';
import { run as findMotif } from './find-motif.run';
import { run as reversePalindromes } from './reverse-palindromes.run';
import { run as restrictionSites } from './restriction-sites.run';
import { run as kmerCounts } from './kmer-counts.run';
import { run as pairwiseAlignment } from './pairwise-alignment.run';
import { run as hammingDistance } from './hamming-distance.run';
import { run as tsTv } from './ts-tv.run';
import { run as consensusProfile } from './consensus-profile.run';
import { run as meltingTemp } from './melting-temp.run';
import { run as primerCheck } from './primer-check.run';
import { run as distanceMatrix } from './distance-matrix.run';
import { run as buildTree } from './build-tree.run';
import { run as newickInfo } from './newick-info.run';
import { run as hardyWeinberg } from './hardy-weinberg.run';
import { run as vcfViewer } from './vcf-viewer.run';
import { run as genbankConvert } from './genbank-convert.run';

const RUNS: Record<string, ToolRun> = {
  'clean-sequence': cleanSequence,
  'sequence-info': sequenceInfo,
  'reverse-complement': reverseComplement,
  'transcribe': transcribe,
  'translate': translate,
  'six-frame': sixFrame,
  'orf-finder': orfFinder,
  'splice-introns': spliceIntrons,
  'protein-mass': proteinMass,
  'find-motif': findMotif,
  'reverse-palindromes': reversePalindromes,
  'restriction-sites': restrictionSites,
  'kmer-counts': kmerCounts,
  'pairwise-alignment': pairwiseAlignment,
  'hamming-distance': hammingDistance,
  'ts-tv': tsTv,
  'consensus-profile': consensusProfile,
  'melting-temp': meltingTemp,
  'primer-check': primerCheck,
  'distance-matrix': distanceMatrix,
  'build-tree': buildTree,
  'newick-info': newickInfo,
  'hardy-weinberg': hardyWeinberg,
  'vcf-viewer': vcfViewer,
  'genbank-convert': genbankConvert,
};

export const TOOLS: readonly Tool[] = TOOL_INFOS.map((tool) => ({ ...tool, run: RUNS[tool.id] }));

export { CATEGORIES } from './catalog';

const byId = new Map(TOOLS.map((tool) => [tool.id, tool]));

export const getTool = (id: string): Tool | undefined => byId.get(id);
