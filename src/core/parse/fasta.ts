export interface FastaRecord {
  id: string;
  description: string;
  sequence: string;
}

function createFastaReader() {
  let header: string | null = null;
  let parts: string[] = [];

  const finish = (): FastaRecord | undefined => {
    if (header === null) return undefined;
    const record = { id: header.split(/\s+/, 1)[0], description: header, sequence: parts.join('') };
    header = null;
    parts = [];
    return record;
  };

  return {
    push(line: string): FastaRecord | undefined {
      if (line.startsWith('>')) {
        const done = finish();
        header = line.slice(1).trim();
        return done;
      }
      const text = line.trim();
      if (header !== null && text) parts.push(text);
      return undefined;
    },
    end: finish,
  };
}

export function parseFasta(text: string): FastaRecord[] {
  const reader = createFastaReader();
  const records: FastaRecord[] = [];
  const lines = text.split(/\r?\n/);
  if (lines.at(-1) === '') lines.pop();
  for (const line of lines) {
    const done = reader.push(line);
    if (done) records.push(done);
  }
  const last = reader.end();
  if (last) records.push(last);
  return records;
}

export async function* streamFasta(lines: AsyncIterable<string>): AsyncGenerator<FastaRecord> {
  const reader = createFastaReader();
  for await (const line of lines) {
    const done = reader.push(line);
    if (done) yield done;
  }
  const last = reader.end();
  if (last) yield last;
}

export function formatFasta(records: readonly FastaRecord[], width = 60): string {
  return records
    .map(({ id, description, sequence }) => {
      const rows = sequence.match(new RegExp(`.{1,${width}}`, 'g')) ?? [];
      return [`>${description || id}`, ...rows].join('\n');
    })
    .join('\n');
}
