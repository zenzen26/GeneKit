import { DIGEST_ENZYMES } from './enzymes.generated';

export interface RestrictionEnzyme {
  name: string;
  site: string;
  cut: number;
}

/**
 * An enzyme that cuts once on each strand, as Bio.Restriction describes it. Cuts are counted from the start of the
 * site: `cut` on the top strand for a site read forward, `reverseCut` for a site found on the bottom strand
 * (the top-strand cut is then `reverseCut` bases before the site), and `overhang` is the top-strand cut minus the
 * bottom-strand cut, negative for a 5' overhang.
 */
export interface DigestEnzyme extends RestrictionEnzyme {
  reverseCut: number;
  overhang: number;
  palindromic: boolean;
  /** The site with ^ at the top-strand cut and _ at the bottom-strand cut, such as G^AATT_C. */
  pattern: string;
}

const RESTRICTION_SITE_NAMES = [
  'AluI', 'ApaI', 'AvaI', 'BamHI', 'BglII', 'ClaI', 'EcoRI', 'EcoRV', 'HaeIII', 'HincII', 'HindIII', 'KpnI', 'MluI',
  'MspI', 'NcoI', 'NdeI', 'NheI', 'NotI', 'PstI', 'SacI', 'SalI', 'SmaI', 'SpeI', 'TaqI', 'XbaI', 'XhoI',
];

/** The palindromic enzymes the Restriction Sites tool searches for. */
export const ENZYMES: readonly RestrictionEnzyme[] = RESTRICTION_SITE_NAMES.map((name) => {
  const { site, cut } = DIGEST_ENZYMES.find((enzyme) => enzyme.name === name)!;
  return { name, site, cut };
});
