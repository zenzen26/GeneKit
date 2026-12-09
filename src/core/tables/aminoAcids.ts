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

// Monoisotopic masses, from Biopython 1.88 Bio.Data.IUPACData.monoisotopic_protein_weights.
export const MONOISOTOPIC_AMINO_ACID_MASS: Readonly<Record<string, number>> = {
  A: 89.047678,
  C: 121.019749,
  D: 133.037508,
  E: 147.053158,
  F: 165.078979,
  G: 75.032028,
  H: 155.069477,
  I: 131.094629,
  K: 146.105528,
  L: 131.094629,
  M: 149.051049,
  N: 132.053492,
  O: 255.158292,
  P: 115.063329,
  Q: 146.069142,
  R: 174.111676,
  S: 105.042593,
  T: 119.058243,
  U: 168.964203,
  V: 117.078979,
  W: 204.089878,
  Y: 181.073893,
};

export const MONOISOTOPIC_WATER_MASS = 18.010565;

// Kyte-Doolittle hydropathy, from Biopython 1.88 Bio.SeqUtils.ProtParamData.kd.
export const KYTE_DOOLITTLE: Readonly<Record<string, number>> = {
  A: 1.8,
  C: 2.5,
  D: -3.5,
  E: -3.5,
  F: 2.8,
  G: -0.4,
  H: -3.2,
  I: 4.5,
  K: -3.9,
  L: 3.8,
  M: 1.9,
  N: -3.5,
  P: -1.6,
  Q: -3.5,
  R: -4.5,
  S: -0.8,
  T: -0.7,
  V: 4.2,
  W: -0.9,
  Y: -1.3,
};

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
