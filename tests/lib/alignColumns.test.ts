import { describe, expect, it } from 'vitest';
import { alignColumns, hasTable } from '../../src/lib/alignColumns';

describe('alignColumns', () => {
  it('pads short and long cells so every column lines up', () => {
    const out = alignColumns('Name\tNote\nA\tshort\nLongerName\tx').split('\n');
    expect(out).toEqual(['Name        Note', 'A           short', 'LongerName  x']);
    const starts = out.map((line) => line.indexOf(line.trim().split(/\s{2,}/)[1]));
    expect(new Set(starts).size).toBe(1);
  });

  it('right-aligns number columns, ignoring the header', () => {
    expect(alignColumns('Pos\tTm\n5\t60.5\n120\t9.25\n7\t-3').split('\n')).toEqual([
      'Pos    Tm',
      '  5  60.5',
      '120  9.25',
      '  7    -3',
    ]);
  });

  it('aligns each table on its own and leaves other lines alone', () => {
    const input = '# one\nA\tB\nlonglong\tC\n\n2 matches\nX\tY\nxx\tyy';
    expect(alignColumns(input)).toBe('# one\nA         B\nlonglong  C\n\n2 matches\nX   Y\nxx  yy');
  });

  it('keeps ragged rows and empty cells, and trims trailing spaces', () => {
    expect(alignColumns('a\tb\tc\nlong\t\t').split('\n')).toEqual(['a     b  c', 'long']);
  });

  it('leaves text without tabs unchanged', () => {
    expect(alignColumns('>seq\nACGT')).toBe('>seq\nACGT');
    expect(hasTable('a\tb')).toBe(true);
    expect(hasTable('ab')).toBe(false);
  });

  it('counts a character with surrogate pairs as one column', () => {
    expect(alignColumns('é\tx\n😀\ty').split('\n')).toEqual(['é  x', '😀  y']);
  });
});
