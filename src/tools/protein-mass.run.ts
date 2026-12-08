import { proteinMass } from '../core/translate/proteinMass';
import { applyToRecords } from './applyToRecords';
import { formatInteger } from '../lib/format';
import type { ToolRun } from './types';

const massFormat = new Intl.NumberFormat('en', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const run: ToolRun = (input) =>
  applyToRecords(
    input,
    (sequence) => {
      const protein = sequence.replace(/\*$/, '');
      return `Length: ${formatInteger(protein.length)} aa\nAverage mass: ${massFormat.format(proteinMass(protein))} Da`;
    },
    'report',
  );
