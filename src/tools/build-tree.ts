import { distanceMatrix, type DistanceModel } from '../core/phylo/distance';
import { toNewick } from '../core/phylo/newick';
import { neighborJoining, upgma } from '../core/phylo/treeBuild';
import { readFastaRecords } from './applyToRecords';
import type { Tool } from './types';

const MAX_SEQUENCES = 300;

export const buildTreeTool: Tool = {
  id: 'build-tree',
  name: 'Build Tree',
  category: 'Phylogeny',
  description:
    'Builds a tree from aligned sequences of equal length and gives it in Newick format with branch lengths. Neighbour-joining gives an unrooted tree; UPGMA assumes a constant rate of change and gives a rooted one. This is a quick sketch, not a substitute for a maximum-likelihood tool such as IQ-TREE.',
  input: 'any',
  output: 'tree',
  options: [
    {
      id: 'method',
      label: 'Method',
      type: 'select',
      choices: [
        { value: 'nj', label: 'Neighbour-joining' },
        { value: 'upgma', label: 'UPGMA' },
      ],
      default: 'nj',
    },
    {
      id: 'model',
      label: 'Distance',
      type: 'select',
      choices: [
        { value: 'p', label: 'p-distance' },
        { value: 'jc', label: 'Jukes-Cantor' },
      ],
      default: 'jc',
    },
  ],
  run: (input, options) => {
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
  },
};
