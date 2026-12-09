import { useState } from 'react';
import { SequenceInput } from '../components/sequence/SequenceInput';
import { hasInput, useInputSources } from '../components/sequence/useInputSources';
import { SequenceOutput } from '../components/sequence/SequenceOutput';
import { Button } from '../components/ui/Button';
import { formatInteger, formatSize } from '../lib/format';
import type { ToolResult } from '../lib/toolResult';
import { useToolJob } from '../lib/useToolJob';
import { defaultOptions, effectiveOutput, type ToolInfo } from '../tools/types';
import { EXAMPLES } from '../tools/examples';
import { OptionField } from '../components/tools/OptionField';

export default function ToolPage({ tool }: { tool: ToolInfo }) {
  const sources = useInputSources();
  const [options, setOptions] = useState(() => defaultOptions(tool));
  const example = EXAMPLES[tool.id];

  /** Puts the tool's made-up example in the Paste box (with any options it needs); Run then shows the result. */
  function tryExample() {
    if (!example) return;
    sources.setText(example.input);
    sources.setMode('paste');
    setOptions({ ...defaultOptions(tool), ...example.options });
  }
  const job = useToolJob();
  const { active } = sources;

  /** Pasted text runs in the background worker too, as a Blob, so even a large paste never freezes the page. */
  function run() {
    if (!active || !hasInput(active)) return;
    job.start({ kind: 'tool', toolId: tool.id, options }, active.kind === 'blob' ? active.loaded.blob : new Blob([active.text]));
  }

  const busy = job.state.status === 'reading' || job.state.status === 'running';
  const outcome: { result: ToolResult } | { error: string } | null =
    job.state.status === 'done'
      ? { result: job.state.outputs[0] }
      : job.state.status === 'failed'
        ? { error: job.state.message }
        : job.state.status === 'cancelled'
          ? { error: 'Cancelled.' }
          : null;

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
            {example && <Button onClick={tryExample} disabled={busy}>Try an Example</Button>}
            {busy && <Button onClick={job.cancel}>Cancel</Button>}
            <span role="status" className="text-sm text-ink-soft">
              {job.state.status === 'reading' &&
                `Reading the input… ${formatSize(job.state.bytes)} of ${formatSize(job.state.total)}`}
              {job.state.status === 'running' && 'Running the tool…'}
              {job.state.status === 'done' &&
                `Done. ${job.state.outputs[0].note ? `${job.state.outputs[0].note} ` : ''}The output has ${formatInteger(job.state.outputs[0].characters)} characters.`}
            </span>
          </div>
          <div role="alert" className="text-sm text-danger">{outcome && 'error' in outcome ? outcome.error : ''}</div>
        </div>
        <div className="min-w-0">
          {outcome && 'result' in outcome ? (
            <SequenceOutput result={outcome.result} fixedWidth={tool.fixedWidth} fileName={`genekit-${tool.id}`} kind={effectiveOutput(tool, undefined)} />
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
