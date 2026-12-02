import { ENZYMES, type RestrictionEnzyme } from '../tables/enzymes';
import { findMotif } from './findMotif';

export interface RestrictionSite {
  enzyme: string;
  site: string;
  start: number;
  position: number;
}

export function findRestrictionSites(sequence: string, enzymes: readonly RestrictionEnzyme[] = ENZYMES): RestrictionSite[] {
  return enzymes
    .flatMap(({ name, site, cut }) =>
      findMotif(sequence, site).map(({ start }) => ({ enzyme: name, site, start, position: start + cut })),
    )
    .sort((a, b) => a.position - b.position || a.enzyme.localeCompare(b.enzyme));
}
