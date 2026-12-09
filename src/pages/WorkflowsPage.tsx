import { RecipeRunner } from '../components/workflows/RecipeRunner';
import { stepWord } from '../components/workflows/stepWord';
import { WorkflowBuilder } from '../components/workflows/WorkflowBuilder';
import { getToolInfo } from '../tools/catalog';
import { PRESETS } from '../workflows/presets';

const START = 'ml-auto rounded-md bg-ink px-3.5 py-2 text-sm font-medium text-white transition-colors hover:bg-ink-hover';

export default function WorkflowsPage({ recipeId, encoded }: { recipeId?: string; encoded?: string }) {
  if (recipeId === 'custom') return <WorkflowBuilder encoded={encoded} />;
  const selected = PRESETS.find((recipe) => recipe.id === recipeId);

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Workflows</h1>
      <p className="mt-1 text-ink-soft text-pretty">
        Run several tools in a row. Each step passes its output to the next.
      </p>

      <ul className="mt-6 divide-y divide-rule rounded-md border border-rule bg-card">
        <li className="flex flex-wrap items-center gap-x-6 gap-y-2 p-4">
          <div className="min-w-56 flex-1">
            <p className="font-medium">Build Your Own</p>
            <p className="text-sm text-ink-soft text-pretty">
              Choose the tools and their options step by step. The workflow is saved in the page link, so you can bookmark
              or share it.
            </p>
          </div>
          <a href="#/workflows/custom" className={START}>Build</a>
        </li>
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
            <a href={`#/workflows/${recipe.id}`} aria-current={recipe.id === recipeId ? 'true' : undefined} className={START}>
              Start
            </a>
          </li>
        ))}
      </ul>

      {selected && <RecipeRunner key={selected.id} recipe={selected} />}
    </>
  );
}
