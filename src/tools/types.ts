export type Kind = 'nucleotide' | 'protein' | 'tree' | 'report' | 'any';

export type OptionValue = string | boolean | number;

export type OptionDef =
  | { id: string; label: string; type: 'select'; choices: readonly { value: string; label: string }[]; default: string }
  | { id: string; label: string; type: 'checkbox'; default: boolean }
  | { id: string; label: string; type: 'number'; default: number; min: number; max: number }
  | { id: string; label: string; type: 'text'; default: string; placeholder?: string };

export type Options = Record<string, OptionValue>;

export type Category = 'Sequence' | 'Central Dogma' | 'Motifs' | 'Alignment' | 'Primers' | 'Phylogeny' | 'Genetics' | 'Formats';

export interface Tool {
  id: string;
  name: string;
  category: Category;
  description: string;
  input: Kind;
  output: Kind;
  options?: readonly OptionDef[];
  fixedWidth?: boolean;
  run(input: string, options: Options): string;
}

export function defaultOptions(tool: Tool): Options {
  return Object.fromEntries((tool.options ?? []).map((o) => [o.id, o.default]));
}

function checkNumbers(tool: Tool, options: Options): void {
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
  return tool.run(input, merged);
}

export function kindsConnect(output: Kind, input: Kind): boolean {
  return output === 'any' || input === 'any' || output === input;
}
