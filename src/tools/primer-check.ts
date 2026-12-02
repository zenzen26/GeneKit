import { checkPrimer } from '../core/stats/primerCheck';
import { applyToRecords } from './applyToRecords';
import type { Tool } from './types';

export const primerCheckTool: Tool = {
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
  run: (input, options) =>
    applyToRecords(
      input,
      (sequence) => {
        const { checks } = checkPrimer(sequence, { sodiumMm: Number(options.sodiumMm), oligoNm: Number(options.oligoNm) });
        const failed = checks.filter((check) => !check.ok).length;
        const lines = checks.map(({ name, ok, detail }) => `${ok ? 'OK   ' : 'Check'}  ${name}: ${detail}`);
        return [failed === 0 ? 'All checks passed.' : `${failed} of ${checks.length} checks need attention.`, ...lines].join('\n');
      },
      'report',
    ),
};
