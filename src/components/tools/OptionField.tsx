import { useId } from 'react';
import type { OptionDef, OptionValue } from '../../tools/types';

/** One tool option as a form field: checkbox, number, text or select. */
export function OptionField({ option, value, onChange }: { option: OptionDef; value: OptionValue; onChange(value: OptionValue): void }) {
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
