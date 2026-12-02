import { internalCount, leafDistances, leaves, missingLengths, parseNewick, totalLength } from '../core/phylo/newick';
import { formatInteger } from '../lib/format';
import type { Tool } from './types';

const MAX_TABLE = 30;
const MAX_LISTED = 50;
const lengthFormat = new Intl.NumberFormat('en', { maximumFractionDigits: 4 });

export const newickInfoTool: Tool = {
  id: 'newick-info',
  name: 'Newick Info',
  category: 'Phylogeny',
  description:
    'Checks a tree in Newick format and reports its leaves, its total branch length and the distance between every pair of leaves. A branch without a length counts as zero.',
  input: 'tree',
  output: 'report',
  fixedWidth: true,
  run: (input) => {
    const tree = parseNewick(input);
    const names = leaves(tree).map((leaf) => leaf.name);
    const missing = missingLengths(tree);

    const lines = [
      `Leaves: ${formatInteger(names.length)}`,
      `Internal nodes: ${formatInteger(internalCount(tree))}`,
      `Total branch length: ${lengthFormat.format(totalLength(tree))}`,
    ];
    if (missing > 0) lines.push(`Branches without a length: ${formatInteger(missing)} (counted as 0)`);
    lines.push(`Leaf names: ${names.slice(0, MAX_LISTED).join(', ')}${names.length > MAX_LISTED ? ` and ${formatInteger(names.length - MAX_LISTED)} more` : ''}`);

    if (names.length < 2) return lines.join('\n');
    if (names.length > MAX_TABLE) {
      lines.push('', `The distance table is shown for trees with up to ${MAX_TABLE} leaves.`);
      return lines.join('\n');
    }
    const { values } = leafDistances(tree);
    lines.push('', 'Distance between leaves', `\t${names.join('\t')}`, ...names.map((name, i) => [name, ...values[i].map((v) => lengthFormat.format(v))].join('\t')));
    return lines.join('\n');
  },
};
