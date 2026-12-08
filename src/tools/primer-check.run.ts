import { checkPrimer } from '../core/stats/primerCheck';
import { applyToRecords } from './applyToRecords';
import type { ToolRun } from './types';

export const run: ToolRun = (input, options) =>
  applyToRecords(
    input,
    (sequence) => {
      const { checks } = checkPrimer(sequence, { sodiumMm: Number(options.sodiumMm), oligoNm: Number(options.oligoNm) });
      const failed = checks.filter((check) => !check.ok).length;
      const lines = checks.map(({ name, ok, detail }) => `${ok ? 'OK   ' : 'Check'}  ${name}: ${detail}`);
      return [failed === 0 ? 'All checks passed.' : `${failed} of ${checks.length} checks need attention.`, ...lines].join('\n');
    },
    'report',
  );
