import type { MtVariant } from './calls';
import { classify, expectedProfile, parsePoly, profileFromVariants, type HaplogroupHit, type Phylotree } from './haplogroup';

/**
 * A contamination check in the way of haplocheck (Weissensteiner et al. 2021): a mix of two people's mtDNA shows as
 * heteroplasmic sites whose two alleles each fit a different haplogroup. Each heteroplasmic site is split into its
 * major allele (the one in most reads) and minor allele; homoplasmic variants go into both profiles. Both profiles
 * are classified. The sample looks contaminated when the two haplogroups differ, sit at least MIN_DISTANCE steps
 * apart in the tree, and are each backed by heteroplasmic sites that define them.
 */

/** Below this, a heteroplasmic call is treated as noise (mutserve's usual detection limit is 1%). */
export const MIN_LEVEL = 0.01;
/** Without a genotype, a call below this fraction counts as heteroplasmic. */
export const HOMOPLASMIC_FROM = 0.95;
export const MIN_DISTANCE = 2;

export interface ContaminationCheck {
  major: HaplogroupHit;
  minor: HaplogroupHit;
  /** Steps between the two haplogroups in the tree (0 when they are the same). */
  distance: number;
  heteroplasmicSites: number;
  /** Heteroplasmic sites whose major allele defines the major haplogroup, and minor allele the minor one. */
  supportingMajor: number;
  supportingMinor: number;
  /** Mean minor-allele level over the supporting sites: the estimated share of the second person's mtDNA. */
  level: number | null;
  contaminated: boolean;
}

const isHeteroplasmic = (variant: MtVariant) =>
  variant.alleleFraction !== null && variant.alleleFraction >= MIN_LEVEL && (variant.heteroplasmic ?? variant.alleleFraction < HOMOPLASMIC_FROM);

function lineage(tree: Phylotree, node: number): number[] {
  const path: number[] = [];
  for (let at = node; at >= 0; at = tree.nodes[at].parent) path.push(at);
  return path;
}

/** Steps from one haplogroup to the other through their nearest common ancestor. */
export function treeDistance(tree: Phylotree, a: number, b: number): number {
  const fromA = lineage(tree, a);
  const fromB = lineage(tree, b);
  const depthInB = new Map(fromB.map((node, depth) => [node, depth]));
  const shared = fromA.findIndex((node) => depthInB.has(node));
  return shared + depthInB.get(fromA[shared])!;
}

const definingMatches = (tree: Phylotree, node: number) => new Set(expectedProfile(tree, node).map((poly) => poly.match));

/** Null when the sample has no heteroplasmic sites to judge by. */
export function checkContamination(tree: Phylotree, variants: readonly MtVariant[]): ContaminationCheck | null {
  const usable = variants.filter((variant) => variant.alleleFraction === null || variant.alleleFraction >= MIN_LEVEL);
  const heteroplasmic = usable.filter(isHeteroplasmic);
  if (heteroplasmic.length === 0) return null;
  const homoplasmic = usable.filter((variant) => !isHeteroplasmic(variant));
  const altIsMajor = (variant: MtVariant) => (variant.alleleFraction ?? 1) >= 0.5;

  // profileFromVariants with a threshold of 0 keeps every call given to it.
  const majorProfile = profileFromVariants([...homoplasmic, ...heteroplasmic.filter(altIsMajor)], 0);
  const minorProfile = profileFromVariants([...homoplasmic, ...heteroplasmic.filter((variant) => !altIsMajor(variant))], 0);
  const [major] = classify(tree, majorProfile, 1).hits;
  const [minor] = classify(tree, minorProfile, 1).hits;

  const majorDefining = definingMatches(tree, major.node);
  const minorDefining = definingMatches(tree, minor.node);
  const matchOf = (variant: MtVariant) => profileFromVariants([variant], 0).map((text) => parsePoly(text).match);
  let supportingMajor = 0;
  let supportingMinor = 0;
  const minorLevels: number[] = [];
  for (const variant of heteroplasmic) {
    const fraction = variant.alleleFraction ?? 0;
    const matches = matchOf(variant);
    // The alt allele is in one profile, the reference allele in the other: count the site for the haplogroup it defines.
    if (altIsMajor(variant) ? matches.some((m) => majorDefining.has(m) && !minorDefining.has(m)) : matches.some((m) => minorDefining.has(m) && !majorDefining.has(m))) {
      if (altIsMajor(variant)) supportingMajor++;
      else supportingMinor++;
      minorLevels.push(altIsMajor(variant) ? 1 - fraction : fraction);
    } else if (altIsMajor(variant) ? matches.some((m) => minorDefining.has(m) && !majorDefining.has(m)) : matches.some((m) => majorDefining.has(m) && !minorDefining.has(m))) {
      // The reference allele carries the haplogroup difference here (a back mutation relative to the rCRS).
      if (altIsMajor(variant)) supportingMinor++;
      else supportingMajor++;
      minorLevels.push(altIsMajor(variant) ? 1 - fraction : fraction);
    }
  }

  const distance = treeDistance(tree, major.node, minor.node);
  const contaminated = major.haplogroup !== minor.haplogroup && distance >= MIN_DISTANCE && supportingMinor >= 1 && supportingMajor + supportingMinor >= 2;
  return {
    major,
    minor,
    distance,
    heteroplasmicSites: heteroplasmic.length,
    supportingMajor,
    supportingMinor,
    level: minorLevels.length > 0 ? minorLevels.reduce((sum, value) => sum + value, 0) / minorLevels.length : null,
    contaminated,
  };
}
