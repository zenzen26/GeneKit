export type MtFeatureKind = 'protein' | 'rRNA' | 'tRNA' | 'control';

export interface MtFeature {
  name: string;
  kind: MtFeatureKind;
  /** 1-based inclusive [start, end] ranges on the rCRS. The control region has two, because it wraps the origin. */
  ranges: readonly (readonly [number, number])[];
  strand: '+' | '-';
  product: string;
}
