import { reverseComplement } from '../sequence/strand';

export interface GenBankPart {
  start: number;
  end: number;
  strand: 1 | -1;
  partialStart: boolean;
  partialEnd: boolean;
}

export interface GenBankFeature {
  type: string;
  location: string;
  strand: 1 | -1 | 0;
  parts: GenBankPart[];
  qualifiers: Record<string, string[]>;
}

export interface GenBankRecord {
  locus: string;
  id: string;
  accession: string;
  description: string;
  sequence: string;
  features: GenBankFeature[];
}

const RANGE = /^([<>]?)(\d+)(?:\.\.([<>]?)(\d+))?$/;

function splitTopLevel(text: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let current = '';
  for (const char of text) {
    if (char === '(') depth++;
    if (char === ')') depth--;
    if (char === ',' && depth === 0) {
      parts.push(current);
      current = '';
    } else {
      current += char;
    }
  }
  parts.push(current);
  return parts;
}

function parseParts(expression: string, strand: 1 | -1): GenBankPart[] {
  const text = expression.trim();
  const complement = /^complement\((.*)\)$/s.exec(text);
  if (complement) return parseParts(complement[1], strand === 1 ? -1 : 1);
  const joined = /^(?:join|order)\((.*)\)$/s.exec(text);
  if (joined) return splitTopLevel(joined[1]).flatMap((part) => parseParts(part, strand));

  const range = RANGE.exec(text);
  if (!range) throw new Error(`Could not read the location "${text}".`);
  const start = Number(range[2]);
  const end = range[4] === undefined ? start : Number(range[4]);
  return [{ start, end, strand, partialStart: range[1] === '<', partialEnd: (range[3] || (range[4] === undefined ? range[1] : '')) === '>' }];
}

function describeStrand(parts: readonly GenBankPart[]): 1 | -1 | 0 {
  if (parts.length === 0) return 0;
  return parts.every((part) => part.strand === parts[0].strand) ? parts[0].strand : 0;
}

function parseFeatures(lines: readonly string[]): GenBankFeature[] {
  const features: { type: string; location: string; qualifiers: Record<string, string[]> }[] = [];
  let current: (typeof features)[number] | undefined;
  let open: { key: string; value: string } | undefined;

  const closeQualifier = () => {
    if (!current || !open) return;
    (current.qualifiers[open.key] ??= []).push(open.value.replaceAll('""', '"'));
    open = undefined;
  };

  for (const line of lines) {
    const start = /^ {5}(\S+)\s+(.*)$/.exec(line);
    if (start) {
      closeQualifier();
      current = { type: start[1], location: start[2].trim(), qualifiers: {} };
      features.push(current);
      continue;
    }
    if (!current) continue;
    const text = line.trim();

    if (open) {
      const closing = text.endsWith('"');
      open.value += (open.key === 'translation' ? '' : ' ') + (closing ? text.slice(0, -1) : text);
      if (closing) closeQualifier();
    } else if (text.startsWith('/')) {
      const qualifier = /^\/([^=\s]+)(?:=(.*))?$/s.exec(text);
      if (!qualifier) continue;
      const [, key, raw] = qualifier;
      if (raw === undefined) current.qualifiers[key] = [...(current.qualifiers[key] ?? []), ''];
      else if (raw.startsWith('"')) {
        const body = raw.slice(1);
        open = { key, value: '' };
        if (body.endsWith('"') && !body.endsWith('""')) {
          open.value = body.slice(0, -1);
          closeQualifier();
        } else {
          open.value = body;
        }
      } else {
        (current.qualifiers[key] ??= []).push(raw);
      }
    } else {
      current.location += text;
    }
  }
  closeQualifier();

  return features.map(({ type, location, qualifiers }) => {
    let parts: GenBankPart[] = [];
    try {
      parts = parseParts(location, 1);
    } catch {
      parts = [];
    }
    return { type, location, strand: describeStrand(parts), parts, qualifiers };
  });
}

function parseRecord(lines: readonly string[]): GenBankRecord {
  let locus = '';
  let accession = '';
  let version = '';
  let definition = '';
  let key = '';
  let section: 'header' | 'features' | 'origin' = 'header';
  const featureLines: string[] = [];
  let sequence = '';

  for (const line of lines) {
    if (line.startsWith('FEATURES')) {
      section = 'features';
      continue;
    }
    if (line.startsWith('ORIGIN')) {
      section = 'origin';
      continue;
    }
    if (section === 'features') {
      if (/^[A-Z]/.test(line)) section = 'header';
      else featureLines.push(line);
      continue;
    }
    if (section === 'origin') {
      sequence += line.replace(/[^A-Za-z]/g, '');
      continue;
    }

    if (/^[A-Z]/.test(line)) {
      key = line.split(/\s+/, 1)[0];
      const value = line.slice(key.length).trim();
      if (key === 'LOCUS') locus = value.split(/\s+/, 1)[0];
      else if (key === 'ACCESSION') accession = value.split(/\s+/, 1)[0];
      else if (key === 'VERSION') version = value.split(/\s+/, 1)[0];
      else if (key === 'DEFINITION') definition = value;
    } else if (key === 'DEFINITION' && line.trim()) {
      definition += ` ${line.trim()}`;
    }
  }

  return {
    locus,
    id: version || accession || locus,
    accession,
    description: definition.replace(/\.$/, ''),
    sequence: sequence.toUpperCase(),
    features: parseFeatures(featureLines),
  };
}

export function parseGenBank(text: string): GenBankRecord[] {
  return text
    .split(/^\/\/\s*$/m)
    .filter((chunk) => chunk.trimStart().startsWith('LOCUS'))
    .map((chunk) => parseRecord(chunk.trim().split(/\r?\n/)));
}

export function extractFeature(record: Pick<GenBankRecord, 'sequence'>, feature: GenBankFeature): string {
  const reversed = feature.parts.length > 0 && feature.parts.every((part) => part.strand === -1);
  const ordered = reversed ? [...feature.parts].reverse() : feature.parts;
  return ordered
    .map((part) => {
      const slice = record.sequence.slice(part.start - 1, part.end);
      return part.strand === -1 ? reverseComplement(slice, 'dna') : slice;
    })
    .join('');
}
