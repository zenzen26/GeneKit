import { distanceMatrix, type DistanceModel } from '../core/phylo/distance';
import { toNewick } from '../core/phylo/newick';
import { neighborJoining, upgma } from '../core/phylo/treeBuild';
import { readFastaRecords } from './applyToRecords';
import type { ToolRun } from './types';

const MAX_SEQUENCES = 300;

export const run: ToolRun = (input, options) => {
  const records = readFastaRecords(input, 2);
  if (records.length > MAX_SEQUENCES) throw new Error(`Up to ${MAX_SEQUENCES} sequences are supported here.`);
  const model = options.model === 'p' ? 'p' : ('jc' as DistanceModel);
  const { names, values } = distanceMatrix(records.map((r) => r.id), records.map((r) => r.sequence), model);

  const bad = values.flat().includes(null);
  if (bad) {
    throw new Error(
      model === 'jc'
        ? 'Some pairs are too different for the Jukes-Cantor correction (they differ at 75% of sites or more) or share no comparable sites. Try p-distance.'
        : 'Some pairs share no comparable A, C, G or T sites, so no distance can be calculated.',
    );
  }
  const matrix = values as number[][];
  return toNewick(options.method === 'upgma' ? upgma(names, matrix) : neighborJoining(names, matrix));
};
