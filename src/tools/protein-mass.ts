import { proteinMass } from '../core/translate/proteinMass';
import { applyToRecords } from './applyToRecords';
import { formatInteger } from '../lib/format';
import type { Tool } from './types';

const massFormat = new Intl.NumberFormat('en', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const proteinMassTool: Tool = {
  id: 'protein-mass',
  name: 'Protein Mass',
  category: 'Central Dogma',
  description: 'Calculates the average molecular mass of a protein in daltons. A trailing stop (*) is ignored.',
  input: 'protein',
  output: 'report',
  run: (input) =>
    applyToRecords(
      input,
      (sequence) => {
        const protein = sequence.replace(/\*$/, '');
        return `Length: ${formatInteger(protein.length)} aa\nAverage mass: ${massFormat.format(proteinMass(protein))} Da`;
      },
      'report',
    ),
};
