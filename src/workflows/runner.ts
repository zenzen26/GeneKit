import { getToolInfo } from '../tools/catalog';
import { KIND_LABELS, effectiveOutput, kindsConnect, runTool, type Kind, type Options, type Tool } from '../tools/types';
import { errorMessage } from '../lib/errorMessage';

export interface Step {
  toolId: string;
  options?: Options;
}

export interface Recipe {
  id: string;
  name: string;
  description: string;
  steps: readonly Step[];
}

export interface StepResult {
  toolId: string;
  output: string;
}

export class RecipeError extends Error {
  constructor(
    readonly stepIndex: number,
    message: string,
  ) {
    super(message);
  }
}

export function checkSteps(steps: readonly Step[]): void {
  if (steps.length === 0) throw new RecipeError(0, 'A recipe needs at least one step.');
  let kind: Kind | undefined;
  let previousName = '';
  steps.forEach((step, i) => {
    const tool = getToolInfo(step.toolId);
    if (!tool) throw new RecipeError(i, `Unknown tool "${step.toolId}".`);
    if (kind !== undefined && !kindsConnect(kind, tool.input)) {
      const gives = kind === 'report' ? 'a report, which ends a workflow' : KIND_LABELS[kind];
      throw new RecipeError(i, `${tool.name} needs ${KIND_LABELS[tool.input]}, but ${previousName} gives ${gives}.`);
    }
    kind = effectiveOutput(tool, kind);
    previousName = tool.name;
  });
}

/** Runs the steps in order. `getTool` gives each step's tool with its code: the registry in the worker, or tools loaded with loadTool. */
export function runRecipe(steps: readonly Step[], input: string, getTool: (id: string) => Tool | undefined): StepResult[] {
  checkSteps(steps);
  const results: StepResult[] = [];
  let current = input;
  steps.forEach((step, i) => {
    try {
      current = runTool(getTool(step.toolId)!, current, step.options);
    } catch (error) {
      throw new RecipeError(i, errorMessage(error));
    }
    results.push({ toolId: step.toolId, output: current });
  });
  return results;
}
