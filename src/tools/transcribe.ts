import { backTranscribe, transcribe } from '../core/sequence/strand';
import { applyToRecords } from './applyToRecords';
import type { Tool } from './types';

export const transcribeTool: Tool = {
  id: 'transcribe',
  name: 'Transcribe',
  category: 'Central Dogma',
  description: 'Converts the coding strand of DNA to RNA (T → U), or RNA back to DNA (U → T).',
  input: 'nucleotide',
  output: 'nucleotide',
  options: [
    {
      id: 'direction',
      label: 'Direction',
      type: 'select',
      choices: [
        { value: 'dna-to-rna', label: 'DNA → RNA' },
        { value: 'rna-to-dna', label: 'RNA → DNA' },
      ],
      default: 'dna-to-rna',
    },
  ],
  run: (input, options) =>
    applyToRecords(input, options.direction === 'rna-to-dna' ? backTranscribe : transcribe, 'fasta'),
};
