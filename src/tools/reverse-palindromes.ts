import { reversePalindromes } from '../core/motifs/palindromes';
import { applyToRecords } from './applyToRecords';
import type { Tool } from './types';

export const reversePalindromesTool: Tool = {
  id: 'reverse-palindromes',
  name: 'Reverse Palindromes',
  category: 'Motifs',
  description:
    'Finds stretches that equal their own reverse complement, such as GAATTC. Only A, C, G and T can form a palindrome.',
  input: 'nucleotide',
  output: 'report',
  options: [
    { id: 'minLength', label: 'Minimum Length', type: 'number', default: 4, min: 2, max: 100 },
    { id: 'maxLength', label: 'Maximum Length', type: 'number', default: 12, min: 2, max: 100 },
  ],
  run: (input, options) => {
    const min = Number(options.minLength);
    const max = Number(options.maxLength);
    if (min > max) throw new Error('Minimum Length cannot be larger than Maximum Length.');
    return applyToRecords(
      input,
      (sequence) => {
        const found = reversePalindromes(sequence, min, max);
        if (found.length === 0) return 'No reverse palindromes.';
        return ['Start\tLength\tSequence', ...found.map((p) => `${p.start}\t${p.length}\t${p.sequence}`)].join('\n');
      },
      'report',
    );
  },
};
