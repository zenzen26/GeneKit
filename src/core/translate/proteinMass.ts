import { AMINO_ACID_MASS, MONOISOTOPIC_AMINO_ACID_MASS, MONOISOTOPIC_WATER_MASS, WATER_MASS } from '../tables/aminoAcids';
import { compensatedSum } from '../stats/sum';

function* residueMasses(protein: string, masses: Readonly<Record<string, number>>) {
  for (const residue of protein.toUpperCase()) {
    const mass = masses[residue];
    if (mass === undefined) throw new Error(`"${residue}" is not a standard amino acid, so the mass can't be calculated.`);
    yield mass;
  }
}

export function proteinMass(protein: string, monoisotopic = false): number {
  if (!protein) return 0;
  const masses = monoisotopic ? MONOISOTOPIC_AMINO_ACID_MASS : AMINO_ACID_MASS;
  return compensatedSum(residueMasses(protein, masses)) - (protein.length - 1) * (monoisotopic ? MONOISOTOPIC_WATER_MASS : WATER_MASS);
}
