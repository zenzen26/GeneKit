const GAP = '  ';
const NUMBER = /^[-+]?(\d[\d,]*\.?\d*|\.\d+)(e[-+]?\d+)?%?$/i;

export const hasTable = (text: string): boolean => text.includes('\t');

function alignBlock(lines: readonly string[]): string[] {
  const rows = lines.map((line) => line.split('\t'));
  const columns = Math.max(...rows.map((row) => row.length));
  const widths = Array.from({ length: columns }, (_, c) => Math.max(...rows.map((row) => [...(row[c] ?? '')].length)));
  // A column of numbers lines up on the right. The first row is a header, so it does not decide.
  const numeric = widths.map((_, c) => rows.length > 1 && rows.slice(1).every((row) => row[c] === undefined || row[c] === '' || NUMBER.test(row[c])));

  return rows.map((row) =>
    row
      .map((cell, c) => {
        if (c === row.length - 1 && !numeric[c]) return cell;
        const pad = ' '.repeat(widths[c] - [...cell].length);
        return numeric[c] ? pad + cell : cell + pad;
      })
      .join(GAP)
      .trimEnd(),
  );
}

/**
 * Lines the columns up in plain text. Each run of consecutive tab-separated lines is one table, so a heading line
 * such as "3 matches" or "# seq1" between tables is left alone and each table gets its own widths.
 */
export function alignColumns(text: string): string {
  const lines = text.split('\n');
  const out: string[] = [];
  for (let i = 0; i < lines.length; ) {
    if (!lines[i].includes('\t')) {
      out.push(lines[i++]);
      continue;
    }
    let end = i;
    while (end < lines.length && lines[end].includes('\t')) end++;
    out.push(...alignBlock(lines.slice(i, end)));
    i = end;
  }
  return out.join('\n');
}
