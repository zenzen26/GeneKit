import type { NearestNeighborOptions } from '../core/stats/meltingTemp';
import type { OptionDef, Options } from './types';

/**
 * PCR buffer options shared by the Tm tools. Defaults are a typical PCR (Primer3's buffer defaults: 50 mM
 * monovalent, 1.5 mM Mg²⁺, 0.6 mM dNTPs) with primer in excess of template, as Biopython recommends for PCR.
 */
export const BUFFER_OPTIONS: readonly OptionDef[] = [
  { id: 'sodiumMm', label: 'Sodium (mM)', type: 'number', default: 50, min: 0, max: 2000 },
  { id: 'magnesiumMm', label: 'Magnesium (mM)', type: 'number', default: 1.5, min: 0, max: 200 },
  { id: 'dntpMm', label: 'dNTPs (mM)', type: 'number', default: 0.6, min: 0, max: 100 },
  { id: 'primerNm', label: 'Primer (nM)', type: 'number', default: 250, min: 1, max: 1000000 },
  { id: 'templateNm', label: 'Template (nM)', type: 'number', default: 0, min: 0, max: 1000000 },
];

/** The buffer options as melting-temperature settings: Owczarzy et al. 2008 (Biopython saltcorr=7). */
export const bufferFrom = (options: Options): NearestNeighborOptions => ({
  sodiumMm: Number(options.sodiumMm),
  magnesiumMm: Number(options.magnesiumMm),
  dntpMm: Number(options.dntpMm),
  primerNm: Number(options.primerNm),
  templateNm: Number(options.templateNm),
  saltCorrection: 7,
});
