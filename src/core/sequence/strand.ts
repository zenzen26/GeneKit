import { DNA_COMPLEMENT, RNA_COMPLEMENT } from '../tables/iupac';

// Spreading a whole genome into an array of characters needs gigabytes, so long sequences are handled in slices.
const SLICE = 1 << 16;

export function reverse(sequence: string): string {
  const parts: string[] = [];
  for (let end = sequence.length; end > 0; end -= SLICE) {
    parts.push([...sequence.slice(Math.max(0, end - SLICE), end)].reverse().join(''));
  }
  return parts.join('');
}

export type Alphabet = 'auto' | 'dna' | 'rna';

export function complement(sequence: string, alphabet: Alphabet = 'auto'): string {
  const hasT = /[Tt]/.test(sequence);
  const hasU = /[Uu]/.test(sequence);
  if (hasT && hasU) throw new Error('Sequence mixes T and U, so it is neither DNA nor RNA.');
  const rna = alphabet === 'auto' ? hasU : alphabet === 'rna';
  const map = rna ? RNA_COMPLEMENT : DNA_COMPLEMENT;
  const parts: string[] = [];
  for (let start = 0; start < sequence.length; start += SLICE) {
    parts.push([...sequence.slice(start, start + SLICE)].map((c) => map[c] ?? c).join(''));
  }
  return parts.join('');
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
