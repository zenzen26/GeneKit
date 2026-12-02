import { DNA_COMPLEMENT, RNA_COMPLEMENT } from '../tables/iupac';

export function reverse(sequence: string): string {
  return [...sequence].reverse().join('');
}

export type Alphabet = 'auto' | 'dna' | 'rna';

export function complement(sequence: string, alphabet: Alphabet = 'auto'): string {
  const hasT = /[Tt]/.test(sequence);
  const hasU = /[Uu]/.test(sequence);
  if (hasT && hasU) throw new Error('Sequence mixes T and U, so it is neither DNA nor RNA.');
  const rna = alphabet === 'auto' ? hasU : alphabet === 'rna';
  const map = rna ? RNA_COMPLEMENT : DNA_COMPLEMENT;
  return [...sequence].map((c) => map[c] ?? c).join('');
}

export function reverseComplement(sequence: string, alphabet: Alphabet = 'auto'): string {
  return reverse(complement(sequence, alphabet));
}

export function transcribe(dna: string): string {
  return dna.replaceAll('T', 'U').replaceAll('t', 'u');
}

export function backTranscribe(rna: string): string {
  return rna.replaceAll('U', 'T').replaceAll('u', 't');
}
