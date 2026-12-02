import { useId, useRef, useState, type DragEvent, type FormEvent, type KeyboardEvent } from 'react';
import { fetchTextWithLimit } from '../../lib/fetchText';
import { MAX_INPUT_BYTES, formatBytes } from '../../lib/limits';
import { Button } from '../ui/Button';

interface SequenceInputProps {
  value: string;
  onChange(value: string): void;
  onRun?(): void;
}

export function SequenceInput({ value, onChange, onRun }: SequenceInputProps) {
  const id = useId();
  const fileInput = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState('');
  const [showUrl, setShowUrl] = useState(false);
  const [url, setUrl] = useState('');
  const [fetching, setFetching] = useState(false);

  async function load(file: File | undefined) {
    if (!file) return;
    if (file.size > MAX_INPUT_BYTES) {
      setMessage(`${file.name} is larger than ${formatBytes(MAX_INPUT_BYTES)}. Use SeqKit or Biopython for files this big.`);
      return;
    }
    setMessage('');
    onChange(await file.text());
  }

  async function loadUrl(event: FormEvent) {
    event.preventDefault();
    setFetching(true);
    setMessage('');
    try {
      onChange(await fetchTextWithLimit(url, MAX_INPUT_BYTES));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    } finally {
      setFetching(false);
    }
  }

  function onDrop(event: DragEvent) {
    event.preventDefault();
    void load(event.dataTransfer.files[0]);
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) onRun?.();
  }

  return (
    <div>
      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
        <label htmlFor={id} className="text-sm font-medium">Input</label>
        <div className="flex gap-2">
          <Button aria-expanded={showUrl} aria-controls={`${id}-url`} onClick={() => setShowUrl((open) => !open)}>
            From URL…
          </Button>
          <Button onClick={() => fileInput.current?.click()}>Load File…</Button>
        </div>
        <input
          ref={fileInput}
          type="file"
          accept=".fa,.fasta,.fna,.fas,.txt,.seq"
          className="hidden"
          aria-label="Load a sequence file"
          onChange={(event) => {
            void load(event.target.files?.[0]);
            event.target.value = '';
          }}
        />
      </div>

      {showUrl && (
        <form id={`${id}-url`} onSubmit={(event) => void loadUrl(event)} className="mb-3 rounded-md border border-rule bg-card p-3">
          <label htmlFor={`${id}-url-field`} className="text-sm font-medium">File URL</label>
          <div className="mt-1.5 flex gap-2">
            <input
              id={`${id}-url-field`}
              name="url"
              type="url"
              inputMode="url"
              required
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              autoComplete="off"
              spellCheck={false}
              placeholder="https://raw.githubusercontent.com/…/sequence.fasta"
              className="min-w-0 flex-1 rounded-md border border-rule bg-paper px-3 py-2 font-mono text-sm"
            />
            <Button type="submit" variant="primary" disabled={fetching || !url.trim()}>
              {fetching ? 'Fetching…' : 'Fetch'}
            </Button>
          </div>
          <p className="mt-2 text-sm text-ink-soft text-pretty">
            Your browser requests the link directly from that site, so the site sees the request. It only works for sites
            that allow cross-origin requests, such as raw GitHub files.
          </p>
        </form>
      )}

      <textarea
        id={id}
        name="sequence"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onDrop={onDrop}
        onDragOver={(event) => event.preventDefault()}
        onKeyDown={onKeyDown}
        spellCheck={false}
        autoComplete="off"
        placeholder="Paste a sequence or FASTA, or drop a file here…"
        className="h-48 w-full resize-y rounded-md border border-rule bg-card p-3 font-mono text-sm break-all lg:h-80"
      />
      <p role="status" className="mt-1 min-h-5 text-sm text-danger">{message}</p>
    </div>
  );
}
