import { findMotifApprox } from '../core/motifs/approxMotif';
import { applyToRecords } from './applyToRecords';
import type { ToolRun } from './types';

export const run: ToolRun = (input, options) =>
  applyToRecords(
    input,
    (sequence) => {
      const hits = findMotifApprox(sequence, String(options.pattern), Number(options.mismatches), {
        bothStrands: options.bothStrands === true,
      });
      if (hits.length === 0) return 'No matches.';
      const rows = hits.map((h) => `${h.start}\t${h.end}\t${h.strand}\t${h.match}\t${h.mismatches}`);
      return [`${hits.length} ${hits.length === 1 ? 'match' : 'matches'}`, 'Start\tEnd\tStrand\tMatch\tMismatches', ...rows].join('\n');
    },
    'report',
  );
