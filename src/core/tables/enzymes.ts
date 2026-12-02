export interface RestrictionEnzyme {
  name: string;
  site: string;
  cut: number;
}

export const ENZYMES: readonly RestrictionEnzyme[] = [
  { name: 'AluI', site: 'AGCT', cut: 2 },
  { name: 'ApaI', site: 'GGGCCC', cut: 5 },
  { name: 'AvaI', site: 'CYCGRG', cut: 1 },
  { name: 'BamHI', site: 'GGATCC', cut: 1 },
  { name: 'BglII', site: 'AGATCT', cut: 1 },
  { name: 'ClaI', site: 'ATCGAT', cut: 2 },
  { name: 'EcoRI', site: 'GAATTC', cut: 1 },
  { name: 'EcoRV', site: 'GATATC', cut: 3 },
  { name: 'HaeIII', site: 'GGCC', cut: 2 },
  { name: 'HincII', site: 'GTYRAC', cut: 3 },
  { name: 'HindIII', site: 'AAGCTT', cut: 1 },
  { name: 'KpnI', site: 'GGTACC', cut: 5 },
  { name: 'MluI', site: 'ACGCGT', cut: 1 },
  { name: 'MspI', site: 'CCGG', cut: 1 },
  { name: 'NcoI', site: 'CCATGG', cut: 1 },
  { name: 'NdeI', site: 'CATATG', cut: 2 },
  { name: 'NheI', site: 'GCTAGC', cut: 1 },
  { name: 'NotI', site: 'GCGGCCGC', cut: 2 },
  { name: 'PstI', site: 'CTGCAG', cut: 5 },
  { name: 'SacI', site: 'GAGCTC', cut: 5 },
  { name: 'SalI', site: 'GTCGAC', cut: 1 },
  { name: 'SmaI', site: 'CCCGGG', cut: 3 },
  { name: 'SpeI', site: 'ACTAGT', cut: 1 },
  { name: 'TaqI', site: 'TCGA', cut: 1 },
  { name: 'XbaI', site: 'TCTAGA', cut: 1 },
  { name: 'XhoI', site: 'CTCGAG', cut: 1 },
];
