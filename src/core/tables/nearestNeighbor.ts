// Allawi and SantaLucia (1997) DNA nearest-neighbour parameters: [delta H (kcal/mol), delta S (cal/mol/K)].
// Copied from Biopython 1.88 Bio.SeqUtils.MeltingTemp.DNA_NN3; tests compare the result with Biopython.
export const NEAREST_NEIGHBOR: Readonly<Record<string, readonly [number, number]>> = {
  'init': [0, 0],
  'init_A/T': [2.3, 4.1],
  'init_G/C': [0.1, -2.8],
  'init_oneG/C': [0, 0],
  'init_allA/T': [0, 0],
  'init_5T/A': [0, 0],
  'sym': [0, -1.4],
  'AA/TT': [-7.9, -22.2],
  'AT/TA': [-7.2, -20.4],
  'TA/AT': [-7.2, -21.3],
  'CA/GT': [-8.5, -22.7],
  'GT/CA': [-8.4, -22.4],
  'CT/GA': [-7.8, -21.0],
  'GA/CT': [-8.2, -22.2],
  'CG/GC': [-10.6, -27.2],
  'GC/CG': [-9.8, -24.4],
  'GG/CC': [-8.0, -19.9],
};
