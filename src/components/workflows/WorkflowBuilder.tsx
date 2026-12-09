import { useEffect, useId, useRef, useState } from 'react';
import { CATEGORIES, getToolInfo } from '../../tools/catalog';
import { KIND_LABELS, defaultOptions, effectiveOutput, type Options } from '../../tools/types';
import { MAX_STEPS, WorkflowLinkError, chainOutput, compatibleTools, decodeSteps, encodeSteps } from '../../workflows/custom';
import { checkSteps, RecipeError, type Step } from '../../workflows/runner';
import { OptionField } from '../tools/OptionField';
import { Button } from '../ui/Button';
import { RecipeRunner } from './RecipeRunner';
import { useCopyFeedback } from '../../lib/useCopyFeedback';

interface BuilderStep {
  /** Stable key for React while steps move around. */
  key: number;
  toolId: string;
  options: Options;
}

let nextKey = 1;
const withDefaults = (step: Step): BuilderStep => {
  const tool = getToolInfo(step.toolId)!;
  return { key: nextKey++, toolId: step.toolId, options: { ...defaultOptions(tool), ...step.options } };
};

function readLink(encoded: string | undefined): { steps: BuilderStep[]; problem: string } {
  if (!encoded) return { steps: [], problem: '' };
  try {
    return { steps: decodeSteps(encoded).map(withDefaults), problem: '' };
  } catch (error) {
    return { steps: [], problem: error instanceof WorkflowLinkError ? error.message : String(error) };
  }
}

const pathFor = (steps: readonly BuilderStep[]) => `#/workflows/custom${steps.length > 0 ? `/${encodeSteps(steps)}` : ''}`;

/** Build a workflow step by step. Its steps live in the page link, so a reload or a shared link brings them back. */
export function WorkflowBuilder({ encoded }: { encoded?: string }) {
  const addId = useId();
  const [initial] = useState(() => readLink(encoded));
  const [steps, setSteps] = useState<BuilderStep[]>(initial.steps);
  const [linkProblem, setLinkProblem] = useState(initial.problem);
  const [choice, setChoice] = useState('');
  const { copy, message, failed } = useCopyFeedback();
  const written = useRef(encoded ?? '');

  // Keep the link in step with the workflow, without adding a history entry for every change.
  useEffect(() => {
    const path = pathFor(steps);
    written.current = path.split('/')[3] ?? '';
    if (window.location.hash !== path) window.history.replaceState(null, '', path);
  }, [steps]);

  // A different link opened while on this page (back button, pasted link): load it.
  useEffect(() => {
    if ((encoded ?? '') === written.current) return;
    const next = readLink(encoded);
    setSteps(next.steps);
    setLinkProblem(next.problem);
  }, [encoded]);

  const last = steps.at(-1);
  const options = compatibleTools(steps);
  const full = steps.length >= MAX_STEPS;
  let problem = '';
  try {
    if (steps.length > 0) checkSteps(steps);
  } catch (error) {
    problem = error instanceof RecipeError ? `Step ${error.stepIndex + 1}: ${error.message}` : String(error);
  }

  const update = (index: number, change: (step: BuilderStep) => BuilderStep | null) =>
    setSteps((current) => current.flatMap((step, i) => (i === index ? (change(step) ?? []) : [step])));
  const move = (index: number, by: -1 | 1) =>
    setSteps((current) => {
      const next = [...current];
      [next[index], next[index + by]] = [next[index + by], next[index]];
      return next;
    });

  function add() {
    if (!choice || full) return;
    setSteps((current) => [...current, withDefaults({ toolId: choice })]);
    setChoice('');
  }

  return (
    <>
      <p className="text-sm"><a href="#/workflows" className="text-accent-strong underline">← Workflows</a></p>
      <h1 className="mt-1 text-2xl font-semibold tracking-tight">Build Your Own Workflow</h1>
      <p className="mt-1 text-ink-soft text-pretty">
        Add tools in the order they should run; each one gets the previous one’s output. Only tools that can take that
        output are offered. The workflow is kept in this page’s link, so bookmark or share it to use it again.
      </p>
      {linkProblem && <p role="alert" className="mt-3 rounded-md border border-danger/40 bg-danger/5 p-3 text-sm text-danger">{linkProblem}</p>}

      <section aria-label="Steps" className="mt-6 space-y-3">
        {steps.length === 0 && <p className="text-sm text-ink-soft">No steps yet. Choose the first tool below.</p>}
        <ol className="space-y-3">
          {steps.map((step, index) => {
            const tool = getToolInfo(step.toolId)!;
            return (
              <li key={step.key} className="rounded-md border border-rule bg-card p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-medium">
                    <span className="mr-2 text-ink-soft tabular-nums">{index + 1}.</span>
                    {tool.name}
                    <span className="ml-2 text-xs font-normal text-ink-soft">
                      takes {KIND_LABELS[tool.input]}, gives {KIND_LABELS[effectiveOutput(tool, chainOutput(steps.slice(0, index)))]}
                    </span>
                  </p>
                  <div className="flex gap-1.5">
                    <Button onClick={() => move(index, -1)} disabled={index === 0} aria-label={`Move step ${index + 1} up`}>↑</Button>
                    <Button onClick={() => move(index, 1)} disabled={index === steps.length - 1} aria-label={`Move step ${index + 1} down`}>↓</Button>
                    <Button onClick={() => update(index, () => null)} aria-label={`Remove step ${index + 1}`}>Remove</Button>
                  </div>
                </div>
                {tool.options && (
                  <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-3">
                    {tool.options.map((option) => (
                      <OptionField
                        key={option.id}
                        option={option}
                        value={step.options[option.id]}
                        onChange={(value) => update(index, (current) => ({ ...current, options: { ...current.options, [option.id]: value } }))}
                      />
                    ))}
                  </div>
                )}
              </li>
            );
          })}
        </ol>

        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor={addId} className="text-sm font-medium">{steps.length === 0 ? 'First step' : 'Next step'}</label>
          <select
            id={addId}
            name="nextTool"
            value={choice}
            onChange={(event) => setChoice(event.target.value)}
            disabled={full}
            className="rounded-md border border-rule bg-card px-2 py-2 text-sm"
          >
            <option value="">Choose a tool…</option>
            {CATEGORIES.map((category) => {
              const inCategory = options.filter((tool) => tool.category === category);
              return inCategory.length > 0 ? (
                <optgroup key={category} label={category}>
                  {inCategory.map((tool) => <option key={tool.id} value={tool.id}>{tool.name}</option>)}
                </optgroup>
              ) : null;
            })}
          </select>
          <Button variant="primary" onClick={add} disabled={!choice || full}>Add Step</Button>
          {steps.length > 0 && <Button onClick={() => setSteps([])}>Clear</Button>}
          {steps.length > 0 && <Button onClick={() => void copy(window.location.href)}>Copy Link</Button>}
          <span role="status" className={`text-sm ${failed ? 'text-danger' : 'text-accent-strong'}`}>{message}</span>
        </div>
        {full && <p className="text-sm text-ink-soft">A workflow can have up to {MAX_STEPS} steps.</p>}
        {last && options.length === 0 && <p className="text-sm text-ink-soft">{getToolInfo(last.toolId)!.name} gives a report, so it has to be the last step.</p>}
        {problem && <p role="alert" className="text-sm text-danger">{problem} Move or remove a step to fix it.</p>}
      </section>

      {steps.length > 0 && !problem && (
        <RecipeRunner key={pathFor(steps)} recipe={{ id: 'custom', name: 'Run It', description: '', steps }} />
      )}
    </>
  );
}
