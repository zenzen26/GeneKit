import { complement, reverse, type Alphabet } from '../core/sequence/strand';
import { applyToRecords } from './applyToRecords';
import type { Tool } from './types';

export const reverseComplementTool: Tool = {
  id: 'reverse-complement',
  name: 'Reverse Complement',
  category: 'Sequence',
  description: 'Reverse, complement, or both. Handles IUPAC ambiguity codes and keeps letter case.',
  input: 'nucleotide',
  output: 'nucleotide',
  options: [
    { id: 'complement', label: 'Complement', type: 'checkbox', default: true },
    { id: 'reverse', label: 'Reverse', type: 'checkbox', default: true },
    {
      id: 'alphabet',
      label: 'Alphabet',
      type: 'select',
      choices: [
        { value: 'auto', label: 'Auto-detect (RNA if it has U)' },
        { value: 'dna', label: 'DNA' },
        { value: 'rna', label: 'RNA' },
      ],
      default: 'auto',
    },
  ],
  run: (input, options) =>
    applyToRecords(
      input,
      (sequence) => {
        const result = options.complement ? complement(sequence, options.alphabet as Alphabet) : sequence;
        return options.reverse ? reverse(result) : result;
      },
      'fasta',
    ),
};
