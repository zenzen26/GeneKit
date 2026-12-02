import { useState } from 'react';
import { alignColumns, hasTable } from '../../lib/alignColumns';
import { resultText, type ToolResult } from '../../lib/toolResult';
import { Button } from '../ui/Button';

const lengthFormat = new Intl.NumberFormat('en');

/** Longer tables are copied and downloaded as they are, because lining up that much text would stall the page. */
const MAX_ALIGN_CHARS = 5_000_000;

interface SequenceOutputProps {
  result: ToolResult;
  label?: string;
  fixedWidth?: boolean;
}

export function SequenceOutput({ result, label = 'Output', fixedWidth = false }: SequenceOutputProps) {
  const [copied, setCopied] = useState(false);
  const [aligned, setAligned] = useState(true);
  const table = hasTable(result.preview);
  const align = table && aligned;
  const alignAll = align && result.characters <= MAX_ALIGN_CHARS;

  async function fullText() {
    const text = await resultText(result);
    return alignAll ? alignColumns(text) : text;
  }

  async function copy() {
    await navigator.clipboard.writeText(await fullText());
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  async function download() {
    const body = alignAll ? await fullText() : result.source;
    const url = URL.createObjectURL(typeof body === 'string' ? new Blob([body], { type: 'text/plain' }) : body);
    const link = Object.assign(document.createElement('a'), { href: url, download: 'genekit-output.txt' });
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <section aria-label={label}>
      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-medium">
          {label} <span className="font-normal text-ink-soft tabular-nums">({lengthFormat.format(result.characters)}&nbsp;characters)</span>
        </h2>
        <div className="flex items-center gap-2">
          {table && (
            <label className="flex items-center gap-1.5 text-sm">
              View
              <select
                name="tableView"
                value={aligned ? 'aligned' : 'tabs'}
                onChange={(event) => setAligned(event.target.value === 'aligned')}
                className="rounded-md border border-rule bg-card px-2 py-1.5 text-ink"
              >
                <option value="aligned">Aligned columns</option>
                <option value="tabs">Tab-separated</option>
              </select>
            </label>
          )}
          <span role="status" className="text-sm text-accent-strong">{copied ? 'Copied' : ''}</span>
          <Button onClick={() => void copy()} disabled={result.truncated}>Copy Output</Button>
          <Button onClick={() => void download()}>Download</Button>
        </div>
      </div>
      <pre
        className={`max-h-96 overflow-auto rounded-md border border-rule bg-card p-3 font-mono text-sm lg:max-h-128 ${
          fixedWidth || table ? 'whitespace-pre' : 'break-all whitespace-pre-wrap'
        }`}
      >
        {align ? alignColumns(result.preview) : result.preview}
      </pre>
      {table && (
        <p className="mt-1.5 text-sm text-ink-soft text-pretty">
          {align
            ? alignAll
              ? 'Columns are lined up with spaces for reading. Copy and Download use the same layout; switch to Tab-separated for a spreadsheet.'
              : 'This table is too long to line up when copying, so Copy and Download give the tab-separated version.'
            : 'Tab-separated, ready to paste into a spreadsheet.'}
        </p>
      )}
      {result.truncated && (
        <p className="mt-1.5 text-sm text-ink-soft text-pretty">
          Showing the first {lengthFormat.format(result.preview.length)} of {lengthFormat.format(result.characters)} characters. Download
          to get all of it.
        </p>
      )}
    </section>
  );
}
