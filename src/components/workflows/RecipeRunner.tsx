import { useState } from 'react';
import { SequenceInput } from '../sequence/SequenceInput';
import { hasInput, useInputSources } from '../sequence/useInputSources';
import { SequenceOutput } from '../sequence/SequenceOutput';
import { Button } from '../ui/Button';
import { formatSize } from '../../lib/format';
import { toResult, type ToolResult } from '../../lib/toolResult';
import { useToolJob } from '../../lib/useToolJob';
import { errorMessage } from '../../lib/errorMessage';
import { getToolInfo, loadTool } from '../../tools/catalog';
import type { Tool } from '../../tools/types';
import { RecipeError, runRecipe, type Recipe } from '../../workflows/runner';

const STEP_WORDS = ['First,', 'Then…', 'Finally,'];

export function stepWord(index: number, total: number): string {
  if (index === 0) return STEP_WORDS[0];
  return index === total - 1 ? STEP_WORDS[2] : STEP_WORDS[1];
}

/** Input, Run button and one output per step, for a preset or a custom workflow. */
export function RecipeRunner({ recipe }: { recipe: Recipe }) {
  const sources = useInputSources();
  const [results, setResults] = useState<(ToolResult & { toolId: string })[]>([]);
  const [error, setError] = useState('');
  const job = useToolJob();
  const { active } = sources;

  async function run() {
    if (!active || !hasInput(active)) return;
    if (active.kind === 'blob') {
      setResults([]);
      setError('');
      job.start({ kind: 'recipe', steps: recipe.steps }, active.loaded.blob);
      return;
    }
    job.reset();
    try {
      const infos = recipe.steps.map((step) => getToolInfo(step.toolId)).filter((info) => info !== undefined);
      const loaded = new Map<string, Tool>((await Promise.all(infos.map(loadTool))).map((tool) => [tool.id, tool]));
      setResults(runRecipe(recipe.steps, active.text, (id) => loaded.get(id)).map((step) => ({ toolId: step.toolId, ...toResult(step.output) })));
      setError('');
    } catch (e) {
      setResults([]);
      setError(e instanceof RecipeError ? `Step ${e.stepIndex + 1}: ${e.message}` : errorMessage(e));
    }
  }

  const busy = job.state.status === 'reading' || job.state.status === 'running';
  const shown = job.state.status === 'done' ? job.state.outputs : results;
  const problem = job.state.status === 'failed' ? job.state.message : job.state.status === 'cancelled' ? 'Cancelled.' : error;

  return (
    <section aria-labelledby="recipe-title" className="mt-8 border-t border-rule pt-6">
      <h2 id="recipe-title" className="text-xl font-semibold tracking-tight">{recipe.name}</h2>
      <div className="mt-4 grid gap-6 lg:grid-cols-2 lg:items-start">
        <div className="min-w-0 space-y-4">
          <SequenceInput sources={sources} onRun={run} />
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="primary" onClick={run} disabled={!hasInput(active) || busy} className="w-full sm:w-auto">Run Workflow</Button>
            {busy && <Button onClick={job.cancel}>Cancel</Button>}
            <span role="status" className="text-sm text-ink-soft">
              {job.state.status === 'reading' && `Reading the file… ${formatSize(job.state.bytes)} of ${formatSize(job.state.total)}`}
              {job.state.status === 'running' && 'Running the workflow…'}
            </span>
          </div>
          <div role="alert" className="text-sm text-danger">{problem}</div>
        </div>
        <div className="min-w-0 space-y-4">
          {shown.map((result, i) => (
            <SequenceOutput
              key={`${result.toolId}-${i}`}
              label={`${i + 1}. ${getToolInfo(result.toolId)?.name ?? result.toolId}`}
              result={result}
              fixedWidth={getToolInfo(result.toolId)?.fixedWidth}
            />
          ))}
        </div>
      </div>
    </section>
  );
}

