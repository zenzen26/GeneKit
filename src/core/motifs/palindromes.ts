const PAIRS: Readonly<Record<string, string>> = { A: 'T', T: 'A', C: 'G', G: 'C' };

export interface Palindrome {
  start: number;
  length: number;
  sequence: string;
}

export function reversePalindromes(sequence: string, minLength = 4, maxLength = 12): Palindrome[] {
  const dna = sequence.toUpperCase().replaceAll('U', 'T');
  const found: Palindrome[] = [];
  for (let center = 1; center < dna.length; center++) {
    let left = center - 1;
    let right = center;
    while (left >= 0 && right < dna.length && PAIRS[dna[left]] === dna[right]) {
      const length = right - left + 1;
      if (length > maxLength) break;
      if (length >= minLength) found.push({ start: left + 1, length, sequence: dna.slice(left, right + 1) });
      left--;
      right++;
    }
  }
  return found.sort((a, b) => a.start - b.start || a.length - b.length);
}
