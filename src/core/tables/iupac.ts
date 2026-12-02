export const DNA_COMPLEMENT = pairs('ACGTRYKMBVDHSWN', 'TGCAYRMKVBHDSWN');
export const RNA_COMPLEMENT = pairs('ACGURYKMBVDHSWN', 'UGCAYRMKVBHDSWN');

function pairs(from: string, to: string): Readonly<Record<string, string>> {
  const map: Record<string, string> = {};
  for (let i = 0; i < from.length; i++) {
    map[from[i]] = to[i];
    map[from[i].toLowerCase()] = to[i].toLowerCase();
  }
  return map;
}

export const IUPAC_BASES: Readonly<Record<string, string>> = {
  A: 'A',
  C: 'C',
  G: 'G',
  T: 'T',
  U: 'T',
  R: 'AG',
  Y: 'CT',
  K: 'GT',
  M: 'AC',
  S: 'CG',
  W: 'AT',
  B: 'CGT',
  D: 'AGT',
  H: 'ACT',
  V: 'ACG',
  N: 'ACGT',
};

export const NUCLEOTIDE_CODES =new Set('ACGTURYKMBVDHSWN');
export const PROTEIN_CODES = new Set('ACDEFGHIKLMNPQRSTVWYBXZUO*');
