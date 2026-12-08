import { useState } from 'react';
import { SequenceInput } from '../components/sequence/SequenceInput';
import { hasInput, useInputSources } from '../components/sequence/useInputSources';
import { SequenceOutput } from '../components/sequence/SequenceOutput';
import { Button } from '../components/ui/Button';
import { formatSize } from '../lib/format';
import { toResult, type ToolResult } from '../lib/toolResult';
import { useToolJob } from '../lib/useToolJob';
import { errorMessage } from '../lib/errorMessage';
import { getToolInfo, loadTool } from '../tools/catalog';
import type { Tool } from '../tools/types';
import { PRESETS } from '../workflows/presets';
import { RecipeError, runRecipe, type Recipe } from '../workflows/runner';

const STEP_WORDS = ['First,', 'Then…', 'Finally,'];

function stepWord(index: number, total: number): string {
  if (index === 0) return STEP_WORDS[0];
  return index === total - 1 ? STEP_WORDS[2] : STEP_WORDS[1];
}

function RecipeRunner({ recipe }: { recipe: Recipe }) {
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

export default function WorkflowsPage({ recipeId }: { recipeId?: string }) {
  const selected = PRESETS.find((recipe) => recipe.id === recipeId);

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Workflows</h1>
      <p className="mt-1 text-ink-soft text-pretty">
        Run several tools in a row. Each step passes its output to the next.
      </p>

      <ul className="mt-6 divide-y divide-rule rounded-md border border-rule bg-card">
        {PRESETS.map((recipe) => (
          <li key={recipe.id} className="flex flex-wrap items-center gap-x-6 gap-y-2 p-4">
            <div className="min-w-56 flex-1">
              <p className="font-medium">{recipe.name}</p>
              <p className="text-sm text-ink-soft text-pretty">{recipe.description}</p>
            </div>
            <ol className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-soft">
              {recipe.steps.map((step, i) => (
                <li key={`${step.toolId}-${i}`}>
                  {stepWord(i, recipe.steps.length)} <span className="font-medium text-ink">{getToolInfo(step.toolId)?.name}</span>
                </li>
              ))}
            </ol>
            <a
              href={`#/workflows/${recipe.id}`}
              aria-current={recipe.id === recipeId ? 'true' : undefined}
              className="ml-auto rounded-md bg-ink px-3.5 py-2 text-sm font-medium text-white transition-colors hover:bg-ink-hover"
            >
              Start
            </a>
          </li>
        ))}
      </ul>

      {selected && <RecipeRunner key={selected.id} recipe={selected} />}
    </>
  );
}
