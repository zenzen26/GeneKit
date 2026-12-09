import { BUFFER_OPTIONS } from './bufferOptions';
import type { ToolInfo } from './types';

export const primerCheckTool: ToolInfo = {
  id: 'primer-check',
  name: 'Primer Check',
  category: 'Primers',
  description:
    'Checks a primer against common rules of thumb: length, GC content, GC at the 3′ end, runs of one base, and Tm in a PCR buffer (magnesium and dNTPs included). These are guidelines, not a substitute for a primer design tool such as Primer3.',
  input: 'nucleotide',
  output: 'report',
  options: BUFFER_OPTIONS,
  maxTextChars: 50 * 1024 * 1024,
  load: () => import('./primer-check.run'),
};
