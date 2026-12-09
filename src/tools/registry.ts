/**
 * Every tool with its code, loaded up front. For the background worker and the tests; the pages use catalog.ts
 * so they download a tool's code only when it runs.
 */
import { TOOL_INFOS } from './catalog';
import type { Tool, ToolRun } from './types';
import * as cleanSequence from './clean-sequence.run';
import * as sequenceInfo from './sequence-info.run';
import * as reverseComplement from './reverse-complement.run';
import * as transcribe from './transcribe.run';
import * as translate from './translate.run';
import * as reverseTranslate from './reverse-translate.run';
import * as sixFrame from './six-frame.run';
import * as orfFinder from './orf-finder.run';
import * as spliceIntrons from './splice-introns.run';
import * as proteinMass from './protein-mass.run';
import * as findMotif from './find-motif.run';
import * as reversePalindromes from './reverse-palindromes.run';
import * as restrictionSites from './restriction-sites.run';
import * as kmerCounts from './kmer-counts.run';
import * as pairwiseAlignment from './pairwise-alignment.run';
import * as hammingDistance from './hamming-distance.run';
import * as tsTv from './ts-tv.run';
import * as consensusProfile from './consensus-profile.run';
import * as meltingTemp from './melting-temp.run';
import * as primerCheck from './primer-check.run';
import * as distanceMatrix from './distance-matrix.run';
import * as buildTree from './build-tree.run';
import * as newickInfo from './newick-info.run';
import * as hardyWeinberg from './hardy-weinberg.run';
import * as vcfViewer from './vcf-viewer.run';
import * as genbankConvert from './genbank-convert.run';

const CODE: Record<string, { run: ToolRun; runBatch?: ToolRun }> = {
  'clean-sequence': cleanSequence,
  'sequence-info': sequenceInfo,
  'reverse-complement': reverseComplement,
  'transcribe': transcribe,
  'translate': translate,
  'reverse-translate': reverseTranslate,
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

export const TOOLS: readonly Tool[] = TOOL_INFOS.map((tool) => ({ ...tool, run: CODE[tool.id].run, runBatch: CODE[tool.id].runBatch }));

export { CATEGORIES } from './catalog';

const byId = new Map(TOOLS.map((tool) => [tool.id, tool]));

export const getTool = (id: string): Tool | undefined => byId.get(id);
