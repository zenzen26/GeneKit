const NUCLEOTIDE = new Set('ACGTURYKMBVDHSWNacgturykmbvdhswn-.');
const MAX_LISTED = 8;

/**
 * Why `text` is not DNA/RNA, or null when every sequence character is a nucleotide code. Header lines (> or ;),
 * whitespace and digits (GenBank-style numbering) are allowed; so are gaps (- and .). Tools that take DNA or RNA run
 * this first, so a protein pasted by mistake is refused instead of being read as IUPAC ambiguity codes.
 */
export function nucleotideProblem(text: string): string | null {
  const bad = new Set<string>();
  let lineStart = true;
  let header = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (char === '\n') {
      lineStart = true;
      header = false;
      continue;
    }
    if (lineStart) {
      header = char === '>' || char === ';';
      lineStart = false;
    }
    if (header || char === ' ' || char === '\t' || char === '\r' || (char >= '0' && char <= '9')) continue;
    if (!NUCLEOTIDE.has(char)) {
      bad.add(char.toUpperCase());
      if (bad.size > MAX_LISTED) break;
    }
  }
  if (bad.size === 0) return null;
  const letters = [...bad].slice(0, MAX_LISTED).sort();
  const shown = letters.map((char) => (char.trim() ? char : JSON.stringify(char))).join(', ');
  const aminoAcids = letters.some((char) => 'EFIJLOPQXZ*'.includes(char));
  return `This needs DNA or RNA, but the input contains ${shown}${bad.size > MAX_LISTED ? ' and more' : ''}, which ${letters.length === 1 ? 'is not a nucleotide code' : 'are not nucleotide codes'}.${aminoAcids ? ' It may be a protein: use a protein tool, or Reverse Translate to get DNA from it.' : ''}`;
}
