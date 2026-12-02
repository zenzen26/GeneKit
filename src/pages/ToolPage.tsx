import { useId, useState } from 'react';
import { SequenceInput } from '../components/sequence/SequenceInput';
import { SequenceOutput } from '../components/sequence/SequenceOutput';
import { Button } from '../components/ui/Button';
import { defaultOptions, runTool, type OptionDef, type OptionValue, type Tool } from '../tools/types';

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
          className="size-4 accent-accent"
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

export default function ToolPage({ tool }: { tool: Tool }) {
  const [input, setInput] = useState('');
  const [options, setOptions] = useState(() => defaultOptions(tool));
  const [result, setResult] = useState<{ output: string } | { error: string } | null>(null);

  function run() {
    try {
      setResult({ output: runTool(tool, input, options) });
    } catch (error) {
      setResult({ error: error instanceof Error ? error.message : String(error) });
    }
  }

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">{tool.name}</h1>
      <p className="mt-1 max-w-prose text-ink-soft text-pretty">{tool.description}</p>

      <div className="mt-6 grid gap-6 lg:grid-cols-2 lg:items-start">
        <div className="min-w-0 space-y-4">
          <SequenceInput value={input} onChange={setInput} onRun={run} />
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
          <Button variant="primary" onClick={run} disabled={!input.trim()} className="w-full sm:w-auto">Run</Button>
          <div role="alert" className="text-sm text-danger">{result && 'error' in result ? result.error : ''}</div>
        </div>
        <div className="min-w-0">
          {result && 'output' in result ? (
            <SequenceOutput output={result.output} fixedWidth={tool.fixedWidth} />
          ) : (
            <p className="hidden rounded-md border border-dashed border-rule p-6 text-sm text-ink-soft lg:block">
              Output appears here.
            </p>
          )}
        </div>
      </div>
    </>
  );
}
