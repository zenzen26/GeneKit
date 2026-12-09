/** "First,", "Then…" or "Finally," for a step in a list of `total` steps. */
const STEP_WORDS = ['First,', 'Then…', 'Finally,'];

export function stepWord(index: number, total: number): string {
  if (index === 0) return STEP_WORDS[0];
  return index === total - 1 ? STEP_WORDS[2] : STEP_WORDS[1];
}
