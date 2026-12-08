import { useId, useState } from 'react';
import { SequenceInput } from '../components/sequence/SequenceInput';
import { hasInput, useInputSources } from '../components/sequence/useInputSources';
import { SequenceOutput } from '../components/sequence/SequenceOutput';
import { Button } from '../components/ui/Button';
import { formatInteger, formatSize } from '../lib/format';
import { toResult, type ToolResult } from '../lib/toolResult';
import { useToolJob } from '../lib/useToolJob';
import { loadTool } from '../tools/catalog';
import { defaultOptions, runTool, type OptionDef, type OptionValue, type ToolInfo } from '../tools/types';
import { errorMessage } from '../lib/errorMessage';

function OptionField({ option, value, onChange }: { option: OptionDef; value: OptionValue; onChange(value: OptionValue): void }) {
  const id = useId();
  if (option.type === 'checkbox') {
    return (
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          name={option.id}
          checked={value === true}
          onChange={(event) => onChange(event.target.checked)}
          className="size-4 accent-ink"
        />
        {option.label}
      </label>
    );
  }
  const fieldClass = 'rounded-md border border-rule bg-card px-2 py-1.5 text-ink';
  if (option.type === 'number') {
    return (
      <div className="flex items-center gap-2 text-sm">
        <label htmlFor={id}>{option.label}</label>
        <input
          id={id}
          name={option.id}
          type="number"
          inputMode="numeric"
          min={option.min}
          max={option.max}
          step="any"
          value={Number.isNaN(value) ? '' : String(value)}
          onChange={(event) => onChange(event.target.value === '' ? Number.NaN : Number(event.target.value))}
          className={`${fieldClass} w-24 tabular-nums`}
        />
      </div>
    );
  }
  if (option.type === 'text') {
    return (
      <div className="flex min-w-0 items-center gap-2 text-sm">
        <label htmlFor={id}>{option.label}</label>
        <input
          id={id}
          name={option.id}
          type="text"
          value={String(value)}
          onChange={(event) => onChange(event.target.value)}
          placeholder={option.placeholder ? `${option.placeholder}…` : undefined}
          autoComplete="off"
          spellCheck={false}
          className={`${fieldClass} min-w-0 font-mono`}
        />
      </div>
    );
  }
  return (
    <div className="flex items-center gap-2 text-sm">
      <label htmlFor={id}>{option.label}</label>
      <select
        id={id}
        name={option.id}
        value={String(value)}
        onChange={(event) => onChange(event.target.value)}
        className={fieldClass}
      >
        {option.choices.map((choice) => (
          <option key={choice.value} value={choice.value}>{choice.label}</option>
        ))}
      </select>
    </div>
  );
}

export default function ToolPage({ tool }: { tool: ToolInfo }) {
  const sources = useInputSources();
  const [options, setOptions] = useState(() => defaultOptions(tool));
  const [result, setResult] = useState<{ result: ToolResult } | { error: string } | null>(null);
  const job = useToolJob();
  const { active } = sources;

  async function run() {
    if (!active || !hasInput(active)) return;
    if (active.kind === 'blob') {
      setResult(null);
      job.start({ kind: 'tool', toolId: tool.id, options }, active.loaded.blob);
      return;
    }
    job.reset();
    try {
      setResult({ result: toResult(runTool(await loadTool(tool), active.text, options)) });
    } catch (error) {
      setResult({ error: errorMessage(error) });
    }
  }

  const busy = job.state.status === 'reading' || job.state.status === 'running';
  const outcome: { result: ToolResult } | { error: string } | null =
    job.state.status === 'done'
      ? { result: job.state.outputs[0] }
      : job.state.status === 'failed'
        ? { error: job.state.message }
        : job.state.status === 'cancelled'
          ? { error: 'Cancelled.' }
          : result;

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">{tool.name}</h1>
      <p className="mt-1 text-ink-soft text-pretty">{tool.description}</p>

      <div className="mt-6 grid gap-6 lg:grid-cols-2 lg:items-start">
        <div className="min-w-0 space-y-4">
          <SequenceInput sources={sources} onRun={run} />
          {tool.options && (
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
              {tool.options.map((option) => (
                <OptionField
                  key={option.id}
                  option={option}
                  value={options[option.id]}
                  onChange={(value) => setOptions((current) => ({ ...current, [option.id]: value }))}
                />
              ))}
            </div>
          )}
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="primary" onClick={run} disabled={!hasInput(active) || busy} className="w-full sm:w-auto">Run</Button>
            {busy && <Button onClick={job.cancel}>Cancel</Button>}
            <span role="status" className="text-sm text-ink-soft">
              {job.state.status === 'reading' &&
                `Reading the file… ${formatSize(job.state.bytes)} of ${formatSize(job.state.total)}`}
              {job.state.status === 'running' && 'Running the tool…'}
              {job.state.status === 'done' && `Done. The output has ${formatInteger(job.state.outputs[0].characters)} characters.`}
            </span>
          </div>
          <div role="alert" className="text-sm text-danger">{outcome && 'error' in outcome ? outcome.error : ''}</div>
        </div>
        <div className="min-w-0">
          {outcome && 'result' in outcome ? (
            <SequenceOutput result={outcome.result} fixedWidth={tool.fixedWidth} />
          ) : (
            <p className="hidden pt-8 text-sm text-ink-soft lg:block">
              Output appears here.
            </p>
          )}
        </div>
      </div>
    </>
  );
}
