import { findRestrictionSites } from '../core/motifs/restriction';
import { ENZYMES } from '../core/tables/enzymes';
import { applyToRecords } from './applyToRecords';
import type { Tool } from './types';

export const restrictionSitesTool: Tool = {
  id: 'restriction-sites',
  name: 'Restriction Sites',
  category: 'Motifs',
  description:
    'Finds where common restriction enzymes cut. Positions are the base after which the top strand is cut, so EcoRI (G^AATTC) at the very start cuts after base 1.',
  input: 'nucleotide',
  output: 'report',
  options: [
    {
      id: 'enzyme',
      label: 'Enzyme',
      type: 'select',
      choices: [{ value: 'all', label: 'All common enzymes' }, ...ENZYMES.map(({ name }) => ({ value: name, label: name }))],
      default: 'all',
    },
  ],
  run: (input, options) =>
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
    ),
};
