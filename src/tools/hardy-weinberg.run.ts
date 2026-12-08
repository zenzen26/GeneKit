import { hardyWeinberg, parseFrequency, type KnownFrequency } from '../core/genetics/hardyWeinberg';
import type { ToolRun } from './types';

const number = new Intl.NumberFormat('en', { maximumSignificantDigits: 3 });
const oneIn = (value: number) => `1 in ${number.format(1 / value)}`;
const withOneIn = (value: number) => `${number.format(value)} (${oneIn(value)})`;

export const run: ToolRun = (input, options) => {
  const result = hardyWeinberg(options.known as KnownFrequency, parseFrequency(input));
  return [
    `Disease allele frequency (q): ${withOneIn(result.q)}`,
    `Affected (q²): ${withOneIn(result.affected)}`,
    `Carriers (2pq): ${withOneIn(result.carriers)}`,
    `Unaffected non-carriers (p²): ${number.format(result.unaffected)}`,
    '',
    'Two carriers: each child has a 25% chance of being affected and a 50% chance of being a carrier.',
    `One affected parent and a partner chosen at random: about a ${number.format(result.q * 100)}% chance that a child is affected.`,
  ].join('\n');
};
