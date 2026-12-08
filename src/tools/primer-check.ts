import type { ToolInfo } from './types';

export const primerCheckTool: ToolInfo = {
  id: 'primer-check',
  name: 'Primer Check',
  category: 'Primers',
  description:
    'Checks a primer against common rules of thumb: length, GC content, GC at the 3′ end, runs of one base, and Tm. These are guidelines, not a substitute for a primer design tool such as Primer3.',
  input: 'nucleotide',
  output: 'report',
  options: [
    { id: 'sodiumMm', label: 'Sodium (mM)', type: 'number', default: 50, min: 1, max: 2000 },
    { id: 'oligoNm', label: 'Oligo (nM)', type: 'number', default: 25, min: 1, max: 1000000 },
  ],
  maxTextChars: 50 * 1024 * 1024,
  load: () => import('./primer-check.run'),
};
