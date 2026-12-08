import { describe, expect, it } from 'vitest';
import { errorMessage } from '../../src/lib/errorMessage';

describe('error messages', () => {
  it('passes ordinary messages through', () => {
    expect(errorMessage(new Error('No ORFs found.'))).toBe('No ORFs found.');
    expect(errorMessage('plain')).toBe('plain');
  });

  it('explains JavaScript out-of-memory errors', () => {
    let caught: unknown;
    try {
      'x'.repeat(2 ** 30);
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(RangeError);
    expect(errorMessage(caught)).toMatch(/too large to hold in the browser’s memory/);
    expect(errorMessage(new RangeError('Array buffer allocation failed'))).toMatch(/too large/);
    expect(errorMessage(new RangeError('Maximum call stack size exceeded'))).toBe('Maximum call stack size exceeded');
  });
});
