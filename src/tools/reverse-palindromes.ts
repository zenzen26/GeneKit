import type { ToolInfo } from './types';

export const reversePalindromesTool: ToolInfo = {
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
  stream: { separator: '\n\n' },
  maxTextChars: 25 * 1024 * 1024,
  load: () => import('./reverse-palindromes.run'),
};
