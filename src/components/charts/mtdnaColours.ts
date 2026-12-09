import type { ComparisonStatus } from '../../core/mtdna/compare';
import type { FractionBand } from '../../core/mtdna/summary';

/** Colours and labels shared by the heteroplasmy map, its legend and its table. */
export const BAND_COLOUR: Record<FractionBand, string> = {
  homoplasmic: '#737373',
  heteroplasmic: '#1d4ed8',
  'low-level': '#b42318',
  unknown: '#a3a3a3',
};

export const BAND_LABEL: Record<FractionBand, string> = {
  homoplasmic: 'Homoplasmic (95% or more)',
  heteroplasmic: 'Heteroplasmic (10% to 95%)',
  'low-level': 'Low level (under 10%)',
  unknown: 'Fraction not given',
};

export const STATUS_COLOUR: Record<ComparisonStatus, string> = {
  shared: '#a3a3a3',
  changed: '#1d4ed8',
  'only-first': '#171717',
  'only-second': '#b42318',
};
