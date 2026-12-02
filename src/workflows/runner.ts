import { getTool } from '../tools/registry';
import { kindsConnect, runTool, type Options } from '../tools/types';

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
  steps.forEach((step, i) => {
    const tool = getTool(step.toolId);
    if (!tool) throw new RecipeError(i, `Unknown tool "${step.toolId}".`);
    const previous = i > 0 ? getTool(steps[i - 1].toolId) : undefined;
    if (previous && !kindsConnect(previous.output, tool.input)) {
      throw new RecipeError(i, `${tool.name} needs ${tool.input} input, but ${previous.name} outputs ${previous.output}.`);
    }
  });
}

export function runRecipe(steps: readonly Step[], input: string): StepResult[] {
  checkSteps(steps);
  const results: StepResult[] = [];
  let current = input;
  steps.forEach((step, i) => {
    try {
      current = runTool(getTool(step.toolId)!, current, step.options);
    } catch (error) {
      throw new RecipeError(i, error instanceof Error ? error.message : String(error));
    }
    results.push({ toolId: step.toolId, output: current });
  });
  return results;
}
