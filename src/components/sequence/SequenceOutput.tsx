import { useState } from 'react';
import { resultText, type ToolResult } from '../../lib/toolResult';
import { Button } from '../ui/Button';

const lengthFormat = new Intl.NumberFormat('en');

interface SequenceOutputProps {
  result: ToolResult;
  label?: string;
  fixedWidth?: boolean;
}

export function SequenceOutput({ result, label = 'Output', fixedWidth = false }: SequenceOutputProps) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    await navigator.clipboard.writeText(await resultText(result));
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  function download() {
    const url = URL.createObjectURL(typeof result.source === 'string' ? new Blob([result.source], { type: 'text/plain' }) : result.source);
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
          <span role="status" className="text-sm text-accent-strong">{copied ? 'Copied' : ''}</span>
          <Button onClick={() => void copy()} disabled={result.truncated}>Copy Output</Button>
          <Button onClick={download}>Download</Button>
        </div>
      </div>
      <pre
        className={`max-h-96 overflow-auto rounded-md border border-rule bg-card p-3 font-mono text-sm lg:max-h-128 ${
          fixedWidth ? 'whitespace-pre' : 'break-all whitespace-pre-wrap'
        }`}
      >
        {result.preview}
      </pre>
      {result.truncated && (
        <p className="mt-1.5 text-sm text-ink-soft text-pretty">
          Showing the first {lengthFormat.format(result.preview.length)} of {lengthFormat.format(result.characters)} characters. Download
          to get all of it.
        </p>
      )}
    </section>
  );
}
