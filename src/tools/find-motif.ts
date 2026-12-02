import { findMotif } from '../core/motifs/findMotif';
import { applyToRecords } from './applyToRecords';
import type { Tool } from './types';

export const findMotifTool: Tool = {
  id: 'find-motif',
  name: 'Find Motif',
  category: 'Motifs',
  description:
    'Finds every occurrence of a motif, including overlapping ones. Use IUPAC codes for ambiguity, such as R for A or G, Y for C or T, N for any base.',
  input: 'nucleotide',
  output: 'report',
  options: [
    { id: 'pattern', label: 'Motif', type: 'text', default: '', placeholder: 'GAATTC or RAATTY' },
    { id: 'bothStrands', label: 'Search both strands', type: 'checkbox', default: false },
  ],
  run: (input, options) =>
    applyToRecords(
      input,
      (sequence) => {
        const hits = findMotif(sequence, String(options.pattern), { bothStrands: options.bothStrands === true });
        if (hits.length === 0) return 'No matches.';
        const rows = hits.map((h) => `${h.start}\t${h.end}\t${h.strand}\t${h.match}`);
        return [`${hits.length} ${hits.length === 1 ? 'match' : 'matches'}`, 'Start\tEnd\tStrand\tMatch', ...rows].join('\n');
      },
      'report',
    ),
};
