import { AMINO_ACID_MASS, WATER_MASS } from '../tables/aminoAcids';

export function proteinMass(protein: string): number {
  if (!protein) return 0;
  let total = 0;
  for (const residue of protein.toUpperCase()) {
    const mass = AMINO_ACID_MASS[residue];
    if (mass === undefined) throw new Error(`"${residue}" is not a standard amino acid, so the mass can't be calculated.`);
    total += mass;
  }
  return total - (protein.length - 1) * WATER_MASS;
}
