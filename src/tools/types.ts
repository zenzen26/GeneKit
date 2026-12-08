export type Kind = 'nucleotide' | 'protein' | 'tree' | 'report' | 'any';

export type OptionValue = string | boolean | number;

export type OptionDef =
  | { id: string; label: string; type: 'select'; choices: readonly { value: string; label: string }[]; default: string }
  | { id: string; label: string; type: 'checkbox'; default: boolean }
  | { id: string; label: string; type: 'number'; default: number; min: number; max: number }
  | { id: string; label: string; type: 'text'; default: string; placeholder?: string };

export type Options = Record<string, OptionValue>;

export type Category = 'Sequence' | 'Central Dogma' | 'Motifs' | 'Alignment' | 'Primers' | 'Phylogeny' | 'Genetics' | 'Formats';

export type ToolRun = (input: string, options: Options) => string;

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
  /** Loads the tool's code (its own chunk, so pages that only list tools never download it). */
  load(): Promise<{ run: ToolRun }>;
}

export interface Tool extends ToolInfo {
  run: ToolRun;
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

export function runTool(tool: Tool, input: string, options: Options = {}): string {
  const merged = { ...defaultOptions(tool), ...options };
  checkNumbers(tool, merged);
  if (tool.maxTextChars !== undefined && input.length > tool.maxTextChars) {
    throw new Error(`${tool.name} takes up to ${Math.round(tool.maxTextChars / 1024 / 1024)} MB of text at a time, because its output is much larger than its input. Split the file first.`);
  }
  return tool.run(input, merged);
}

export function kindsConnect(output: Kind, input: Kind): boolean {
  return output === 'any' || input === 'any' || output === input;
}
