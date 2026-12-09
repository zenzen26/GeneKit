import { BUFFER_OPTIONS } from './bufferOptions';
import type { ToolInfo } from './types';

export const inSilicoPcrTool: ToolInfo = {
  id: 'in-silico-pcr',
  name: 'In-silico PCR',
  category: 'Primers',
  description:
    'Predicts the products of a primer pair on a template. Paste FASTA with three records in this order: the template, then the forward primer, then the reverse primer, each primer written 5′ to 3′ as ordered. A primer binds where it has no more than the allowed mismatches and its last bases at the 3′ end match exactly; IUPAC codes in primers match any of their bases. Each product lists its size, position, mismatches and sequence, with the primers as written at its ends. Also checks the pair: Tm in the PCR buffer, Tm difference, GC content, complementarity between and within the primers (anywhere and at the 3′ ends, where primer dimers start) and hairpins. These checks count consecutive base pairs, like Primer3’s older ANY and END scores; they are not thermodynamic (ΔG) predictions.',
  input: 'nucleotide',
  output: 'report',
  options: [
    { id: 'maxMismatches', label: 'Mismatches allowed per primer', type: 'number', default: 1, min: 0, max: 5 },
    // Mismatches in the last few bases stop polymerase extending the primer; Primer-BLAST also weighs the last 5.
    { id: 'threePrimeExact', label: '3′ bases that must match exactly', type: 'number', default: 5, min: 0, max: 30 },
    { id: 'maxProductLength', label: 'Longest product (bp)', type: 'number', default: 5000, min: 1, max: 100000 },
    { id: 'circular', label: 'Circular template (plasmid, mtDNA)', type: 'checkbox', default: false },
    ...BUFFER_OPTIONS,
  ],
  fixedWidth: true,
  load: () => import('./in-silico-pcr.run'),
};
