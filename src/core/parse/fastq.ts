import { FormatError } from './FormatError';

export interface FastqRecord {
  id: string;
  description: string;
  sequence: string;
  quality: string;
}

export function createFastqReader() {
  const group: string[] = [];
  let lineNumber = 0;
  let groupStart = 0;

  return {
    push(line: string): FastqRecord | undefined {
      lineNumber++;
      if (group.length === 0) {
        if (!line.trim()) return undefined;
        groupStart = lineNumber;
      }
      group.push(line);
      if (group.length < 4) return undefined;

      const [header, sequence, plus, quality] = group.splice(0);
      const label = header.slice(1, 40);
      if (!header.startsWith('@')) {
        throw new FormatError(`Line ${groupStart}: a FASTQ record must start with "@": ${header.slice(0, 40)}`, groupStart);
      }
      if (!plus.startsWith('+')) {
        throw new FormatError(`Line ${groupStart + 2}: record "${label}" is missing the "+" line.`, groupStart + 2);
      }
      if (sequence.length !== quality.length) {
        throw new FormatError(
          `Line ${groupStart + 3}: record "${label}" has different sequence and quality lengths (${sequence.length} and ${quality.length}).`,
          groupStart + 3,
        );
      }
      const description = header.slice(1).trim();
      return { id: description.split(/\s+/, 1)[0], description, sequence, quality };
    },
    end(): void {
      if (group.length > 0) {
        throw new FormatError(`Line ${groupStart}: the file ended in the middle of a record.`, groupStart);
      }
    },
  };
}

export function parseFastq(text: string): FastqRecord[] {
  const reader = createFastqReader();
  const records: FastqRecord[] = [];
  const lines = text.split(/\r?\n/);
  if (lines.at(-1) === '') lines.pop();
  for (const line of lines) {
    const record = reader.push(line);
    if (record) records.push(record);
  }
  reader.end();
  return records;
}

export async function* streamFastq(lines: AsyncIterable<string>): AsyncGenerator<FastqRecord> {
  const reader = createFastqReader();
  for await (const line of lines) {
    const record = reader.push(line);
    if (record) yield record;
  }
  reader.end();
}

export function formatFastq(records: readonly FastqRecord[]): string {
  return records.map(({ id, description, sequence, quality }) => `@${description || id}\n${sequence}\n+\n${quality}`).join('\n');
}
