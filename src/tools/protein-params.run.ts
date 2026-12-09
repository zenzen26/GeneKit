import { proteinParams, type ProteinParams } from '../core/protein/params';
import { AMINO_ACID_BY_LETTER } from '../core/tables/aminoAcids';
import { applyToRecords } from './applyToRecords';
import { formatInteger } from '../lib/format';
import type { ToolRun } from './types';

const OTHER_LETTERS: Readonly<Record<string, { three: string; meaning: string }>> = {
  B: { three: 'Asx', meaning: 'Asp or Asn' },
  J: { three: 'Xle', meaning: 'Leu or Ile' },
  O: { three: 'Pyl', meaning: 'pyrrolysine' },
  U: { three: 'Sec', meaning: 'selenocysteine' },
  X: { three: 'Xaa', meaning: 'any amino acid' },
  Z: { three: 'Glx', meaning: 'Glu or Gln' },
};
const AMBIGUOUS = 'BJXZ';

const decimals = (digits: number) => new Intl.NumberFormat('en', { minimumFractionDigits: digits, maximumFractionDigits: digits });
const two = decimals(2);
const three = decimals(3);
const one = decimals(1);

const listLetters = (letters: string[]) => letters.map((letter) => `${letter} = ${OTHER_LETTERS[letter].meaning}`).join(', ');

function extinctionLine(label: string, epsilon: number, mass: number | null): string {
  const abs = mass === null ? 'not calculated without a mass' : three.format(epsilon / mass);
  return `  ${label}: ${formatInteger(epsilon)} M⁻¹ cm⁻¹ (Abs 0.1% = ${abs})`;
}

function report(p: ProteinParams): string {
  const ambiguous = p.nonStandard.filter((letter) => AMBIGUOUS.includes(letter));
  const noMass = `not calculated (no defined mass for ${listLetters(ambiguous)})`;
  const notStandard = (what: string) => `not calculated (the ${what} has values only for the 20 standard amino acids, not ${listLetters(p.nonStandard)})`;
  const lines = [
    `Length: ${formatInteger(p.length)} aa`,
    `Average mass: ${p.averageMass === null ? noMass : `${two.format(p.averageMass)} Da`}`,
    `Monoisotopic mass: ${p.monoisotopicMass === null ? noMass : `${two.format(p.monoisotopicMass)} Da`}`,
    `Theoretical pI: ${two.format(p.isoelectricPoint)}`,
    'Extinction coefficient at 280 nm, in water:',
    extinctionLine('All Cys reduced', p.extinctionReduced, p.averageMass),
    extinctionLine('All Cys pairs form cystines', p.extinctionCystines, p.averageMass),
    `Instability index: ${p.instabilityIndex === null ? notStandard('dipeptide table') : `${two.format(p.instabilityIndex)} (${p.instabilityIndex > 40 ? 'unstable' : 'stable'}; above 40 counts as unstable)`}`,
    `GRAVY (Kyte-Doolittle): ${p.gravy === null ? notStandard('scale') : three.format(p.gravy)}`,
    `Aromaticity (F + W + Y): ${three.format(p.aromaticity)}`,
    `Secondary structure fraction: helix ${three.format(p.helix)}, turn ${three.format(p.turn)}, sheet ${three.format(p.sheet)}`,
    'Amino acid composition:',
    ...p.composition.map(({ letter, count, percent }) => {
      const code = AMINO_ACID_BY_LETTER[letter]?.three ?? OTHER_LETTERS[letter].three;
      return `  ${code} (${letter}) ${formatInteger(count).padStart(7)} ${one.format(percent).padStart(6)}%`;
    }),
  ];
  if (p.extinctionReduced === 0) {
    lines.push('Note: no Trp or Tyr, so the extinction coefficient is 0 and absorbance at 280 nm cannot measure this protein.');
  }
  if (p.nonStandard.length) {
    lines.push(
      `Note: letters other than the 20 standard amino acids (${listLetters(p.nonStandard)}) count toward the length and the percentages, but are treated as uncharged for the pI and as not absorbing at 280 nm, as Biopython does.`,
    );
  }
  return lines.join('\n');
}

export const run: ToolRun = (input) =>
  applyToRecords(
    input,
    (sequence) => {
      const protein = sequence.replace(/\*$/, '');
      return protein ? report(proteinParams(protein)) : 'Empty sequence: nothing to calculate.';
    },
    'report',
  );
