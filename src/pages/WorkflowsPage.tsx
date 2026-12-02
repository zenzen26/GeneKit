import { useState } from 'react';
import { SequenceInput } from '../components/sequence/SequenceInput';
import { SequenceOutput } from '../components/sequence/SequenceOutput';
import { Button } from '../components/ui/Button';
import { getTool } from '../tools/registry';
import { PRESETS } from '../workflows/presets';
import { RecipeError, runRecipe, type Recipe, type StepResult } from '../workflows/runner';

const STEP_WORDS = ['First,', 'Then…', 'Finally,'];

function stepWord(index: number, total: number): string {
  if (index === 0) return STEP_WORDS[0];
  return index === total - 1 ? STEP_WORDS[2] : STEP_WORDS[1];
}

function RecipeRunner({ recipe }: { recipe: Recipe }) {
  const [input, setInput] = useState('');
  const [results, setResults] = useState<StepResult[]>([]);
  const [error, setError] = useState('');

  function run() {
    try {
      setResults(runRecipe(recipe.steps, input));
      setError('');
    } catch (e) {
      setResults([]);
      setError(e instanceof RecipeError ? `Step ${e.stepIndex + 1}: ${e.message}` : String(e));
    }
  }

  return (
    <section aria-labelledby="recipe-title" className="mt-8 border-t border-rule pt-6">
      <h2 id="recipe-title" className="text-xl font-semibold tracking-tight">{recipe.name}</h2>
      <div className="mt-4 grid gap-6 lg:grid-cols-2 lg:items-start">
        <div className="min-w-0 space-y-4">
          <SequenceInput value={input} onChange={setInput} onRun={run} />
          <Button variant="primary" onClick={run} disabled={!input.trim()} className="w-full sm:w-auto">Run Workflow</Button>
          <div role="alert" className="text-sm text-danger">{error}</div>
        </div>
        <div className="min-w-0 space-y-4">
          {results.map((result, i) => (
            <SequenceOutput
              key={`${result.toolId}-${i}`}
              label={`${i + 1}. ${getTool(result.toolId)?.name ?? result.toolId}`}
              output={result.output}
              fixedWidth={getTool(result.toolId)?.fixedWidth}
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
      <p className="mt-1 max-w-prose text-ink-soft text-pretty">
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
                  {stepWord(i, recipe.steps.length)} <span className="font-medium text-ink">{getTool(step.toolId)?.name}</span>
                </li>
              ))}
            </ol>
            <a
              href={`#/workflows/${recipe.id}`}
              aria-current={recipe.id === recipeId ? 'true' : undefined}
              className="ml-auto rounded-md bg-accent px-3.5 py-2 text-sm font-medium text-white transition-colors hover:bg-accent-strong"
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
