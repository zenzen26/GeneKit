/**
 * The message to show for a caught error. JavaScript's own out-of-memory errors ("Invalid string length",
 * "Array buffer allocation failed") mean nothing to a reader, so they are explained instead.
 */
export function errorMessage(error: unknown): string {
  if (error instanceof RangeError && /invalid string length|allocation failed|invalid array length/i.test(error.message)) {
    return 'The result is too large to hold in the browser’s memory (a single text can be at most about 500 million characters). Try a smaller file, or options that give less output.';
  }
  return error instanceof Error ? error.message : String(error);
}
