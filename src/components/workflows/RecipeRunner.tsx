import { SequenceInput } from '../sequence/SequenceInput';
import { hasInput, useInputSources } from '../sequence/useInputSources';
import { SequenceOutput } from '../sequence/SequenceOutput';
import { Button } from '../ui/Button';
import { formatSize } from '../../lib/format';
import { useToolJob } from '../../lib/useToolJob';
import { getToolInfo } from '../../tools/catalog';
import type { Recipe } from '../../workflows/runner';
import { effectiveOutput, type Kind } from '../../tools/types';

/** Input, Run button and one output per step, for a preset or a custom workflow. */
export function RecipeRunner({ recipe }: { recipe: Recipe }) {
  const sources = useInputSources();
  const job = useToolJob();
  const { active } = sources;

  /** Pasted text runs in the background worker too, as a Blob, so a large paste never freezes the page. */
  function run() {
    if (!active || !hasInput(active)) return;
    job.start({ kind: 'recipe', steps: recipe.steps }, active.kind === 'blob' ? active.loaded.blob : new Blob([active.text]));
  }

  /** What each step gives, following Clean Sequence's "same" through the chain, for Send to. */
  const kinds = recipe.steps.reduce<Kind[]>((list, step) => {
    const tool = getToolInfo(step.toolId);
    return tool ? [...list, effectiveOutput(tool, list.at(-1))] : list;
  }, []);
  const busy = job.state.status === 'reading' || job.state.status === 'running';
  const shown = job.state.status === 'done' ? job.state.outputs : [];
  const problem = job.state.status === 'failed' ? job.state.message : job.state.status === 'cancelled' ? 'Cancelled.' : '';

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
              {job.state.status === 'reading' && `Reading the input… ${formatSize(job.state.bytes)} of ${formatSize(job.state.total)}`}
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
              fileName={`genekit-step${i + 1}-${result.toolId}`}
              kind={kinds[i]}
            />
          ))}
        </div>
      </div>
    </section>
  );
}

