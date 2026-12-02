import { useState } from 'react';
import { Button } from '../ui/Button';

const lengthFormat = new Intl.NumberFormat('en');

interface SequenceOutputProps {
  output: string;
  label?: string;
  fixedWidth?: boolean;
}

export function SequenceOutput({ output, label = 'Output', fixedWidth = false }: SequenceOutputProps) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    await navigator.clipboard.writeText(output);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  function download() {
    const url = URL.createObjectURL(new Blob([output], { type: 'text/plain' }));
    const link = Object.assign(document.createElement('a'), { href: url, download: 'genekit-output.txt' });
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <section aria-label={label}>
      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-medium">
          {label} <span className="font-normal text-ink-soft tabular-nums">({lengthFormat.format(output.length)}&nbsp;characters)</span>
        </h2>
        <div className="flex items-center gap-2">
          <span role="status" className="text-sm text-accent-strong">{copied ? 'Copied' : ''}</span>
          <Button onClick={() => void copy()}>Copy Output</Button>
          <Button onClick={download}>Download</Button>
        </div>
      </div>
      <pre
        className={`max-h-96 overflow-auto rounded-md border border-rule bg-card p-3 font-mono text-sm lg:max-h-128 ${
          fixedWidth ? 'whitespace-pre' : 'break-all whitespace-pre-wrap'
        }`}
      >
        {output}
      </pre>
    </section>
  );
}
