import { RCRS_LENGTH, RCRS_SEQUENCE } from './annotate';

export interface Allele {
  position: number;
  ref: string;
  alt: string;
}

/**
 * Left-aligns and trims an indel against the rCRS, as `vt normalize` and `bcftools norm` do, so the same insertion
 * written two ways (for example in the poly-C tracts at 303–315 and 16184–16193) gets one form. SNVs, multi-base
 * substitutions and alleles whose REF is not the rCRS come back unchanged.
 */
export function normalizeAllele({ position, ref, alt }: Allele): Allele {
  ref = ref.toUpperCase();
  alt = alt.toUpperCase();
  if (ref === alt || ref.length === alt.length || !/^[ACGTN]+$/.test(ref) || !/^[ACGTN]*$/.test(alt)) return { position, ref, alt };
  if (position < 1 || position + ref.length - 1 > RCRS_LENGTH || RCRS_SEQUENCE.slice(position - 1, position - 1 + ref.length) !== ref) {
    return { position, ref, alt };
  }

  for (let changed = true; changed; ) {
    changed = false;
    if (ref.length > 0 && alt.length > 0 && ref.at(-1) === alt.at(-1)) {
      ref = ref.slice(0, -1);
      alt = alt.slice(0, -1);
      changed = true;
    }
    if ((ref.length === 0 || alt.length === 0) && position > 1) {
      const before = RCRS_SEQUENCE[position - 2];
      ref = before + ref;
      alt = before + alt;
      position--;
      changed = true;
    }
  }
  while (ref.length >= 2 && alt.length >= 2 && ref[0] === alt[0]) {
    ref = ref.slice(1);
    alt = alt.slice(1);
    position++;
  }
  return { position, ref, alt };
}
