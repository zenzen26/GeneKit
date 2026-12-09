import { nucleotideProblem } from '../core/sequence/validate';

/**
 * What a tool takes and gives, for chaining tools in workflows.
 * - sequence: DNA, RNA or protein (whichever the input was);
 * - same (output only): the same kind as the input, as Clean Sequence gives;
 * - any (input only): any text;
 * - report: a result to read, which ends a chain.
 */
export type Kind = 'nucleotide' | 'protein' | 'sequence' | 'tree' | 'vcf' | 'genbank' | 'counts' | 'report' | 'same' | 'any';

export const KIND_LABELS: Record<Kind, string> = {
  nucleotide: 'DNA/RNA',
  protein: 'protein',
  sequence: 'DNA, RNA or protein',
  tree: 'tree (Newick)',
  vcf: 'VCF',
  genbank: 'GenBank',
  counts: 'genotype counts',
  report: 'report',
  same: 'same as input',
  any: 'any text',
};

export type OptionValue = string | boolean | number;

export type OptionDef =
  | { id: string; label: string; type: 'select'; choices: readonly { value: string; label: string }[]; default: string }
  | { id: string; label: string; type: 'checkbox'; default: boolean }
  | { id: string; label: string; type: 'number'; default: number; min: number; max: number }
  | { id: string; label: string; type: 'text'; default: string; placeholder?: string };

export type Options = Record<string, OptionValue>;

export type Category = 'Sequence' | 'Central Dogma' | 'Motifs' | 'Alignment' | 'Primers' | 'Phylogeny' | 'Genetics' | 'Formats';

export type ToolRun = (input: string, options: Options) => string;

/** Runs a file a batch of records at a time, remembering earlier batches (for tools such as Filter Sequences). */
export interface BatchRunner {
  run(batch: string): string;
  /** One line about the whole run, shown beside the result, such as how many records were kept. */
  note(): string;
}

export type StartStream = (options: Options) => BatchRunner;

/** What the menus, search and option forms need. The code that does the work loads separately, with `load`. */
export interface ToolInfo {
  id: string;
  name: string;
  category: Category;
  description: string;
  input: Kind;
  output: Kind;
  options?: readonly OptionDef[];
  fixedWidth?: boolean;
  /** Longest input, in characters, this tool can handle. Set it for tools that use a lot of memory for their size. */
  maxTextChars?: number;
  /**
   * Set when a big file can run a batch of FASTA records at a time: the output for the whole file equals the batch
   * outputs joined by `separator` (tests/tools/streaming.test.ts checks this for every tool that sets it). Tools that
   * treat each record on its own need nothing more; tools whose records depend on earlier ones export `startStream`.
   * `emptyMessage` is the error for a file with no output at all.
   */
  stream?: { separator: string; emptyMessage?: string };
  /** Loads the tool's code (its own chunk, so pages that only list tools never download it). */
  load(): Promise<{ run: ToolRun; runBatch?: ToolRun; startStream?: StartStream }>;
}

export interface Tool extends ToolInfo {
  run: ToolRun;
  /** For streaming: like `run`, but may return '' for a batch with nothing to report instead of throwing. */
  runBatch?: ToolRun;
  /** For streaming with state carried from batch to batch; used instead of `runBatch`. */
  startStream?: StartStream;
}

export function defaultOptions(tool: ToolInfo): Options {
  return Object.fromEntries((tool.options ?? []).map((o) => [o.id, o.default]));
}

function checkNumbers(tool: ToolInfo, options: Options): void {
  for (const option of tool.options ?? []) {
    if (option.type !== 'number') continue;
    const value = Number(options[option.id]);
    if (!Number.isFinite(value) || value < option.min || value > option.max) {
      throw new Error(`${option.label} must be a number between ${option.min} and ${option.max}.`);
    }
  }
}

export function runTool(tool: Tool, input: string, options: Options = {}, batch = false): string {
  const merged = { ...defaultOptions(tool), ...options };
  checkNumbers(tool, merged);
  if (tool.maxTextChars !== undefined && input.length > tool.maxTextChars) {
    const what = batch ? 'one sequence' : 'text at a time';
    throw new Error(`${tool.name} takes up to ${Math.round(tool.maxTextChars / 1024 / 1024)} MB of ${what}, because it needs a lot of memory for its input. Split the file first.`);
  }
  if (tool.input === 'nucleotide') {
    const problem = nucleotideProblem(input);
    if (problem) throw new Error(problem);
  }
  return (batch && tool.runBatch ? tool.runBatch : tool.run)(input, merged);
}

/** Whether a step that gives `output` can feed a step that takes `input`. A report ends a chain. */
export function kindsConnect(output: Kind, input: Kind): boolean {
  if (output === 'report') return false;
  if (input === 'any') return true;
  const sequences: Kind[] = ['nucleotide', 'protein', 'sequence'];
  if (input === 'sequence') return sequences.includes(output);
  if (output === 'sequence') return sequences.includes(input);
  return output === input;
}

/** What a step really gives, following "same" through from the step before (a first step's "same" is a sequence). */
export function effectiveOutput(tool: Pick<ToolInfo, 'output'>, before: Kind | undefined): Kind {
  return tool.output === 'same' ? (before ?? 'sequence') : tool.output;
}
