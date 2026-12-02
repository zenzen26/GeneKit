export type KnownFrequency = 'affected' | 'allele' | 'carrier';

export interface HardyWeinberg {
  q: number;
  p: number;
  affected: number;
  carriers: number;
  unaffected: number;
}

export function parseFrequency(text: string): number {
  const value = text.trim().toLowerCase().replaceAll(',', '');
  if (!value) throw new Error('Enter a frequency, such as 1/2500, 1 in 2500, 0.04% or 0.0004.');

  const ratio = /^(\d+(?:\.\d+)?)\s*(?:\/|in|:)\s*(\d+(?:\.\d+)?)$/.exec(value);
  if (ratio) {
    const [numerator, denominator] = [Number(ratio[1]), Number(ratio[2])];
    if (denominator === 0) throw new Error('The bottom of the fraction cannot be 0.');
    return numerator / denominator;
  }
  const percent = /^(\d+(?:\.\d+)?(?:e[-+]?\d+)?)\s*%$/.exec(value);
  if (percent) return Number(percent[1]) / 100;

  const number = Number(value);
  if (!Number.isFinite(number)) throw new Error(`"${text.trim()}" is not a frequency. Use a fraction such as 1/2500, a percentage such as 0.04%, or a decimal such as 0.0004.`);
  return number;
}

export function hardyWeinberg(known: KnownFrequency, value: number): HardyWeinberg {
  const limit = known === 'carrier' ? 0.5 : 1;
  if (!(value > 0) || value > limit) {
    const label = { affected: 'affected frequency', allele: 'allele frequency', carrier: 'carrier frequency' }[known];
    throw new Error(`The ${label} must be above 0 and at most ${limit === 0.5 ? '0.5 (1 in 2)' : '1'}.`);
  }
  const q = known === 'affected' ? Math.sqrt(value) : known === 'allele' ? value : (1 - Math.sqrt(1 - 2 * value)) / 2;
  const p = 1 - q;
  return { q, p, affected: q * q, carriers: 2 * p * q, unaffected: p * p };
}
