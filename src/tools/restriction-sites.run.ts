import { findRestrictionSites } from '../core/motifs/restriction';
import { ENZYMES } from '../core/tables/enzymes';
import { applyToRecords } from './applyToRecords';
import type { ToolRun } from './types';

export const run: ToolRun = (input, options) =>
  applyToRecords(
    input,
    (sequence) => {
      const chosen = ENZYMES.filter(({ name }) => options.enzyme === 'all' || name === options.enzyme);
      const sites = findRestrictionSites(sequence, chosen);
      if (sites.length === 0) return 'No cut sites found.';
      const lines = chosen.flatMap(({ name, site, cut }) => {
        const cuts = sites.filter((s) => s.enzyme === name).map((s) => s.position - 1);
        return cuts.length ? [`${name} (${site.slice(0, cut)}^${site.slice(cut)})\tcuts after ${cuts.join(', ')}`] : [];
      });
      return lines.join('\n');
    },
    'report',
  );
