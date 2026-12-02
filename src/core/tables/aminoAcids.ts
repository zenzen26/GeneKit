// Average masses of the free amino acids, from Biopython 1.88 Bio.Data.IUPACData.protein_weights.
export const AMINO_ACID_MASS: Readonly<Record<string, number>> = {
  A: 89.0932,
  C: 121.1582,
  D: 133.1027,
  E: 147.1293,
  F: 165.1891,
  G: 75.0666,
  H: 155.1546,
  I: 131.1729,
  K: 146.1876,
  L: 131.1729,
  M: 149.2113,
  N: 132.1179,
  O: 255.3134,
  P: 115.1305,
  Q: 146.1445,
  R: 174.201,
  S: 105.0926,
  T: 119.1192,
  U: 168.0532,
  V: 117.1463,
  W: 204.2252,
  Y: 181.1885,
};

export const WATER_MASS = 18.0153;

export interface AminoAcid {
  letter: string;
  three: string;
  name: string;
}

export const AMINO_ACIDS: readonly AminoAcid[] = [
  { letter: 'A', three: 'Ala', name: 'Alanine' },
  { letter: 'R', three: 'Arg', name: 'Arginine' },
  { letter: 'N', three: 'Asn', name: 'Asparagine' },
  { letter: 'D', three: 'Asp', name: 'Aspartic acid' },
  { letter: 'C', three: 'Cys', name: 'Cysteine' },
  { letter: 'Q', three: 'Gln', name: 'Glutamine' },
  { letter: 'E', three: 'Glu', name: 'Glutamic acid' },
  { letter: 'G', three: 'Gly', name: 'Glycine' },
  { letter: 'H', three: 'His', name: 'Histidine' },
  { letter: 'I', three: 'Ile', name: 'Isoleucine' },
  { letter: 'L', three: 'Leu', name: 'Leucine' },
  { letter: 'K', three: 'Lys', name: 'Lysine' },
  { letter: 'M', three: 'Met', name: 'Methionine' },
  { letter: 'F', three: 'Phe', name: 'Phenylalanine' },
  { letter: 'P', three: 'Pro', name: 'Proline' },
  { letter: 'S', three: 'Ser', name: 'Serine' },
  { letter: 'T', three: 'Thr', name: 'Threonine' },
  { letter: 'W', three: 'Trp', name: 'Tryptophan' },
  { letter: 'Y', three: 'Tyr', name: 'Tyrosine' },
  { letter: 'V', three: 'Val', name: 'Valine' },
];

export const AMINO_ACID_BY_LETTER: Readonly<Record<string, AminoAcid>> = Object.fromEntries(
  AMINO_ACIDS.map((aminoAcid) => [aminoAcid.letter, aminoAcid]),
);
