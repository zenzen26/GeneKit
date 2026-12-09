/**
 * seqkit-like record filtering. Each record goes through these steps in file order, and stops at the first it fails:
 * 1. length between `minLength` and `maxLength` (0 = no maximum);
 * 2. header (the whole line after ">" or "@") contains `pattern`, or matches it as a regular expression;
 * 3. `unique`: the sequence (exact, case-sensitive) has not been seen before in a record that reached this step;
 * 4. `fraction` < 1: one number u is drawn from mulberry32(seed) and the record is kept if u < fraction;
 * 5. `first` > 0: once that many records are kept, every later record is dropped (and draws no number).
 * The filter keeps its state between calls, so a file can be fed to it a batch of records at a time.
 */
export interface RecordFilterSettings {
  minLength: number;
  maxLength: number;
  pattern: string;
  regex: boolean;
  unique: boolean;
  fraction: number;
  seed: number;
  first: number;
}

/**
 * mulberry32 (Tommy Ettinger's 32-bit generator): a uniform number in [0, 1) per call. Mirrored in
 * scripts/generate-filter-fixtures.py, so a seed gives the same sample in both.
 */
export function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), state | 1);
    t = (t + Math.imul(t ^ (t >>> 7), t | 61)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

function headerTest(pattern: string, regex: boolean): ((header: string) => boolean) | undefined {
  if (!pattern) return undefined;
  if (!regex) return (header) => header.includes(pattern);
  let compiled: RegExp;
  try {
    compiled = new RegExp(pattern);
  } catch (error) {
    throw new Error(`"${pattern}" is not a valid regular expression: ${(error as Error).message}`, { cause: error });
  }
  return (header) => compiled.test(header);
}

function checkSettings(s: RecordFilterSettings): void {
  const whole: [string, number][] = [['The minimum length', s.minLength], ['The maximum length', s.maxLength], ['The random seed', s.seed], ['The number of records to keep', s.first]];
  for (const [label, value] of whole) {
    if (!Number.isInteger(value) || value < 0) throw new Error(`${label} must be a whole number, 0 or more.`);
  }
  if (s.maxLength > 0 && s.maxLength < s.minLength) throw new Error('The maximum length is below the minimum length.');
  if (!(s.fraction > 0 && s.fraction <= 1)) throw new Error('The fraction to keep must be above 0 and at most 1.');
}

export function createRecordFilter(settings: RecordFilterSettings) {
  checkSettings(settings);
  const { minLength, maxLength, unique, fraction, first } = settings;
  const matches = headerTest(settings.pattern, settings.regex);
  const random = mulberry32(settings.seed);
  const sequences = new Set<string>();
  let seen = 0;
  let kept = 0;

  return {
    keep(header: string, sequence: string): boolean {
      seen++;
      if (first > 0 && kept >= first) return false;
      if (sequence.length < minLength || (maxLength > 0 && sequence.length > maxLength)) return false;
      if (matches && !matches(header)) return false;
      if (unique) {
        if (sequences.has(sequence)) return false;
        sequences.add(sequence);
      }
      if (fraction < 1 && random() >= fraction) return false;
      kept++;
      return true;
    },
    get seen() {
      return seen;
    },
    get kept() {
      return kept;
    },
  };
}
