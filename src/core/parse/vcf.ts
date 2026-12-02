import { FormatError } from './FormatError';

export type VcfValue = number | string | boolean | null | (number | string | null)[];

export interface VcfFieldDef {
  number: string;
  type: string;
  description: string;
}

export interface VcfHeader {
  fileFormat: string;
  samples: string[];
  contigs: string[];
  info: Record<string, VcfFieldDef>;
  format: Record<string, VcfFieldDef>;
  filters: Record<string, string>;
}

export interface VcfRecord {
  chrom: string;
  pos: number;
  id: string | null;
  ref: string;
  alt: string[];
  qual: number | null;
  filter: string[] | null;
  info: Record<string, VcfValue>;
  format: string[];
  samples: Record<string, Record<string, VcfValue>>;
}

function parseAttributes(body: string): Record<string, string> {
  const attributes: Record<string, string> = {};
  for (const match of body.matchAll(/(\w+)=("(?:[^"\\]|\\.)*"|[^,]*)/g)) {
    attributes[match[1]] = match[2].replace(/^"|"$/g, '').replace(/\\(.)/g, '$1');
  }
  return attributes;
}

function convert(raw: string, type: string): number | string | null {
  if (raw === '.') return null;
  if (type === 'Integer') return Number.parseInt(raw, 10);
  if (type === 'Float') return Number.parseFloat(raw);
  return raw;
}

function parseValue(raw: string, def: VcfFieldDef | undefined): VcfValue {
  if (!def) return raw;
  if (def.type === 'Flag') return true;
  if (raw === '.' && def.number !== '1') return [];
  const values = raw.split(',').map((part) => convert(part, def.type));
  // Some callers (mutserve) declare Number=1 but write one value per allele. Keep them all instead of dropping the rest.
  return def.number === '1' && values.length === 1 ? values[0] : values;
}

export function createVcfReader() {
  const header: VcfHeader = { fileFormat: '', samples: [], contigs: [], info: {}, format: {}, filters: {} };
  let lineNumber = 0;

  function fieldDef(attributes: Record<string, string>): VcfFieldDef {
    return { number: attributes.Number ?? '.', type: attributes.Type ?? 'String', description: attributes.Description ?? '' };
  }

  return {
    header,
    push(line: string): VcfRecord | undefined {
      lineNumber++;
      if (!line.trim()) return undefined;

      if (line.startsWith('##')) {
        const eq = line.indexOf('=');
        const key = line.slice(2, eq);
        const value = line.slice(eq + 1);
        if (key === 'fileformat') header.fileFormat = value;
        else if (value.startsWith('<')) {
          const attributes = parseAttributes(value.slice(1, value.lastIndexOf('>')));
          if (key === 'INFO') header.info[attributes.ID] = fieldDef(attributes);
          else if (key === 'FORMAT') header.format[attributes.ID] = fieldDef(attributes);
          else if (key === 'FILTER') header.filters[attributes.ID] = attributes.Description ?? '';
          else if (key === 'contig') header.contigs.push(attributes.ID);
        }
        return undefined;
      }

      if (line.startsWith('#')) {
        header.samples = line.split('\t').slice(9);
        return undefined;
      }

      const fields = line.split('\t');
      if (fields.length < 8) throw new FormatError(`Line ${lineNumber}: a VCF record needs at least 8 tab-separated columns, but this has ${fields.length}.`, lineNumber);
      const [chrom, posText, id, ref, alt, qual, filter, infoText] = fields;
      const pos = Number(posText);
      if (!Number.isInteger(pos) || pos < 0) throw new FormatError(`Line ${lineNumber}: POS "${posText}" is not a whole number.`, lineNumber);

      const info: Record<string, VcfValue> = {};
      if (infoText && infoText !== '.') {
        for (const item of infoText.split(';')) {
          const eq = item.indexOf('=');
          if (eq === -1) info[item] = true;
          else info[item.slice(0, eq)] = parseValue(item.slice(eq + 1), header.info[item.slice(0, eq)]);
        }
      }

      const format = fields[8] && fields[8] !== '.' ? fields[8].split(':') : [];
      const samples: Record<string, Record<string, VcfValue>> = {};
      header.samples.forEach((name, i) => {
        const raw = fields[9 + i];
        if (raw === undefined) return;
        const values = raw.split(':');
        const call: Record<string, VcfValue> = {};
        format.forEach((key, k) => {
          if (values[k] === undefined) return;
          call[key] = key === 'GT' ? values[k] : parseValue(values[k], header.format[key]);
        });
        samples[name] = call;
      });

      return {
        chrom,
        pos,
        id: id === '.' ? null : id,
        ref,
        alt: alt === '.' ? [] : alt.split(','),
        qual: qual === '.' ? null : Number(qual),
        filter: filter === '.' ? null : filter.split(';'),
        info,
        format,
        samples,
      };
    },
  };
}

export function parseVcf(text: string): { header: VcfHeader; records: VcfRecord[] } {
  const reader = createVcfReader();
  const records: VcfRecord[] = [];
  for (const line of text.split(/\r?\n/)) {
    const record = reader.push(line);
    if (record) records.push(record);
  }
  return { header: reader.header, records };
}
