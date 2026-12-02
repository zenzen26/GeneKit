import { GENETIC_CODES, type GeneticCodeKey } from '../core/tables/codons';
import { findOrfs } from '../core/translate/orfs';
import { flatMapRecords } from './applyToRecords';
import type { Tool } from './types';

export const orfFinderTool: Tool = {
  id: 'orf-finder',
  name: 'ORF Finder',
  category: 'Central Dogma',
  description:
    'Finds open reading frames on both strands, from a start codon to the next stop, and outputs their proteins as FASTA. Coordinates are 1-based on the forward strand.',
  input: 'nucleotide',
  output: 'protein',
  options: [
    { id: 'minLength', label: 'Minimum Length (aa)', type: 'number', default: 30, min: 1, max: 100000 },
    {
      id: 'code',
      label: 'Genetic Code',
      type: 'select',
      choices: Object.entries(GENETIC_CODES).map(([value, { id, name }]) => ({ value, label: `${id}. ${name}` })),
      default: 'standard',
    },
    { id: 'alternativeStarts', label: 'Allow alternative start codons', type: 'checkbox', default: false },
  ],
  run: (input, options) => {
    const output = flatMapRecords(input, ({ id, sequence }) =>
      findOrfs(sequence, {
        code: options.code as GeneticCodeKey,
        minLength: Number(options.minLength),
        alternativeStarts: options.alternativeStarts === true,
      }).map((orf, i) => {
        const name = `${id}_orf${i + 1}`;
        const signedFrame = `${orf.strand}${orf.frame}`;
        const note = orf.hasStop ? '' : ' no stop';
        return {
          id: name,
          description: `${name} ${signedFrame} ${orf.start}-${orf.end} ${orf.protein.length}aa${note}`,
          sequence: orf.protein,
        };
      }),
    );
    if (!output) throw new Error('No ORFs found. Try a lower minimum length.');
    return output;
  },
};
