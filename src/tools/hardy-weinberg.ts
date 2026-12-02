import { hardyWeinberg, parseFrequency, type KnownFrequency } from '../core/genetics/hardyWeinberg';
import type { Tool } from './types';

const number = new Intl.NumberFormat('en', { maximumSignificantDigits: 3 });
const oneIn = (value: number) => `1 in ${number.format(1 / value)}`;
const withOneIn = (value: number) => `${number.format(value)} (${oneIn(value)})`;

export const hardyWeinbergTool: Tool = {
  id: 'hardy-weinberg',
  name: 'Carrier Frequency',
  category: 'Genetics',
  description:
    'Hardy-Weinberg calculator for a recessive condition. Enter one frequency (such as 1/2500, 1 in 2500, 0.04% or 0.0004) and choose what it is; you get the others. It assumes an autosomal recessive condition, random mating and no selection, so treat it as an estimate for a whole population, not for one family.',
  input: 'any',
  output: 'report',
  options: [
    {
      id: 'known',
      label: 'The number is the',
      type: 'select',
      choices: [
        { value: 'affected', label: 'Frequency of affected people' },
        { value: 'carrier', label: 'Frequency of carriers' },
        { value: 'allele', label: 'Frequency of the disease allele' },
      ],
      default: 'affected',
    },
  ],
  run: (input, options) => {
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
  },
};
