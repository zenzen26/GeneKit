import { useId, useRef, useState, type DragEvent, type FormEvent, type KeyboardEvent } from 'react';
import { readPreview } from '../../core/parse/preview';
import { FetchTextError, fetchBlobWithLimit } from '../../lib/fetchText';
import { formatSize } from '../../lib/format';
import { MAX_LARGE_FILE_BYTES } from '../../lib/limits';
import { Button } from '../ui/Button';
import type { InputMode, InputSources, LoadedInput } from './useInputSources';
import { errorMessage } from '../../lib/errorMessage';
import { efetchUrl, fileNameFor, MAX_ACCESSIONS, ncbiHttpProblem, ncbiProblem, parseAccessions, type NcbiFormat } from '../../lib/ncbi';
import { recentFiles, storageWarning, useRecentFiles, type RecentFile } from '../../lib/recentFiles';

/** Whole records can be large (a chromosome is hundreds of MB), so NCBI gets longer than an ordinary link. */
const NCBI_TIMEOUT_MS = 120_000;

const MODES: readonly { mode: InputMode; label: string }[] = [
  { mode: 'paste', label: 'Paste' },
  { mode: 'file', label: 'Load File' },
  { mode: 'url', label: 'From URL or NCBI' },
];

async function toLoaded(name: string, blob: Blob): Promise<LoadedInput> {
  const { text, truncated } = await readPreview(blob);
  return { name, size: blob.size, blob, preview: text, previewTruncated: truncated };
}

function nameFromUrl(rawUrl: string): string {
  try {
    const last = new URL(rawUrl.trim()).pathname.split('/').filter(Boolean).pop();
    return last ? decodeURIComponent(last) : new URL(rawUrl.trim()).hostname;
  } catch {
    return 'download';
  }
}

function LoadedPanel({ loaded, onRemove, removeLabel }: { loaded: LoadedInput; onRemove(): void; removeLabel: string }) {
  return (
    <div className="rounded-md border border-rule bg-card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule p-3">
        <p className="min-w-0 text-sm">
          <span className="font-medium break-all">{loaded.name}</span> <span className="text-ink-soft">· {formatSize(loaded.size)}</span>
        </p>
        <Button onClick={onRemove}>{removeLabel}</Button>
      </div>
      <pre
        aria-label={`Preview of ${loaded.name}`}
        className="max-h-48 overflow-auto p-3 font-mono text-sm break-all whitespace-pre-wrap lg:max-h-64"
      >
        {loaded.preview || '(empty file)'}
      </pre>
      <p className="border-t border-rule p-3 text-sm text-ink-soft text-pretty">
        {loaded.previewTruncated ? 'Showing the start of the file. ' : ''}The whole file is read in the background when you run the tool.
      </p>
    </div>
  );
}

function RecentFiles({ current, onPick }: { current: LoadedInput | null; onPick(file: RecentFile): void }) {
  const { files, saved } = useRecentFiles();
  if (files.length === 0) return null;
  const warning = storageWarning(files, saved);
  return (
    <section aria-label="Recent files" className="mt-3 rounded-md border border-rule bg-card p-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-sm font-medium">Recent files</h3>
        <a href="#/settings" className="text-sm text-accent-strong underline">Manage</a>
      </div>
      <ul className="mt-2 space-y-1">
        {files.map((file) => {
          const inUse = current?.name === file.name && current.size === file.size;
          return (
            <li key={file.id}>
              <button
                type="button"
                onClick={() => onPick(file)}
                aria-pressed={inUse}
                className={`flex w-full flex-wrap items-baseline gap-x-2 rounded-md border px-2 py-1.5 text-left text-sm ${
                  inUse ? 'border-ink bg-soft' : 'border-transparent hover:border-rule'
                }`}
              >
                <span className="font-medium break-all">{file.name}</span>
                <span className="text-ink-soft">
                  {formatSize(file.size)} · {file.source === 'url' ? 'from a URL' : 'from this computer'}
                  {inUse ? ' · in use' : ''}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="mt-2 text-xs text-ink-soft text-pretty">
        {saved
          ? 'The last 5 files you loaded are kept in this browser, so you can pick one again without loading it. They are never uploaded.'
          : 'This browser would not store files, so these are kept only until you close or reload the page.'}
      </p>
      {warning && <p role="note" className="mt-2 rounded-md border border-danger/40 bg-danger/5 p-2 text-xs text-danger text-pretty">{warning}</p>}
    </section>
  );
}

interface SequenceInputProps {
  sources: InputSources;
  onRun?(): void;
}

export function SequenceInput({ sources, onRun }: SequenceInputProps) {
  const id = useId();
  const fileInput = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState('');
  const [fetching, setFetching] = useState(false);
  const [accessions, setAccessions] = useState('');
  const [ncbiFormat, setNcbiFormat] = useState<NcbiFormat>('fasta');
  const { mode, setMode, text, setText, file, setFile, url: fetched, setUrl: setFetched, urlText: url, setUrlText: setUrl } = sources;

  async function load(chosen: File | undefined) {
    if (!chosen) return;
    if (chosen.size > MAX_LARGE_FILE_BYTES) {
      setMessage(`${chosen.name} is larger than ${formatSize(MAX_LARGE_FILE_BYTES)}. Use SeqKit or Biopython for files this big.`);
      return;
    }
    setMessage('');
    try {
      setFile(await toLoaded(chosen.name, chosen));
      setMode('file');
      void recentFiles.add({ name: chosen.name, size: chosen.size, source: 'file', blob: chosen });
    } catch (error) {
      setMessage(`${chosen.name} could not be read: ${errorMessage(error)}`);
    }
  }

  async function loadUrl(event: FormEvent) {
    event.preventDefault();
    setFetching(true);
    setMessage('');
    try {
      const blob = await fetchBlobWithLimit(url, MAX_LARGE_FILE_BYTES);
      const name = nameFromUrl(url);
      setFetched(await toLoaded(name, blob));
      void recentFiles.add({ name, size: blob.size, source: 'url', url: url.trim(), blob });
    } catch (error) {
      setMessage(errorMessage(error));
    } finally {
      setFetching(false);
    }
  }

  async function loadNcbi(event: FormEvent) {
    event.preventDefault();
    setFetching(true);
    setMessage('');
    try {
      const ids = parseAccessions(accessions);
      const address = efetchUrl(ids, ncbiFormat);
      const blob = await fetchBlobWithLimit(address, MAX_LARGE_FILE_BYTES, NCBI_TIMEOUT_MS).catch((error: unknown) => {
        throw error instanceof FetchTextError && error.status ? new Error(ncbiHttpProblem(error.status, ids)) : error;
      });
      const problem = ncbiProblem(await blob.slice(0, 2000).text());
      if (problem) throw new Error(problem);
      const name = fileNameFor(ids, ncbiFormat);
      setFetched(await toLoaded(name, blob));
      void recentFiles.add({ name, size: blob.size, source: 'url', url: address, blob });
    } catch (error) {
      setMessage(errorMessage(error));
    } finally {
      setFetching(false);
    }
  }

  function onDrop(event: DragEvent) {
    event.preventDefault();
    void load(event.dataTransfer.files[0]);
  }

  /** Uses a recent file in the current tab without loading it again. */
  async function pick(recent: RecentFile) {
    setMessage('');
    try {
      const loaded = await toLoaded(recent.name, recent.blob);
      if (mode === 'url') setFetched(loaded);
      else setFile(loaded);
      void recentFiles.add({ name: recent.name, size: recent.size, source: recent.source, url: recent.url, blob: recent.blob });
    } catch (error) {
      setMessage(`${recent.name} could not be read: ${errorMessage(error)}`);
    }
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) onRun?.();
  }

  return (
    <div onDrop={onDrop} onDragOver={(event) => event.preventDefault()}>
      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
        <span id={`${id}-label`} className="text-sm font-medium">Input</span>
        <div role="group" aria-labelledby={`${id}-label`} className="flex gap-1.5">
          {MODES.map(({ mode: option, label }) => (
            <button
              key={option}
              type="button"
              aria-pressed={mode === option}
              onClick={() => {
                setMode(option);
                setMessage('');
              }}
              className={`rounded-md border px-3 py-1.5 text-sm font-medium transition-colors ${
                mode === option ? 'border-ink bg-ink text-white' : 'border-rule bg-card text-ink hover:border-ink'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {mode === 'paste' && (
        <>
          <label htmlFor={id} className="sr-only">Pasted sequence</label>
          <textarea
            id={id}
            name="sequence"
            value={text}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={onKeyDown}
            spellCheck={false}
            autoComplete="off"
            placeholder="Paste a sequence or FASTA, or drop a file here…"
            className="h-48 w-full resize-y rounded-md border border-rule bg-card p-3 font-mono text-sm break-all lg:h-80"
          />
        </>
      )}

      {mode === 'file' && (
        <>
          <input
            ref={fileInput}
            type="file"
            accept=".fa,.fasta,.fna,.fas,.txt,.seq,.gb,.gbk,.vcf,.nwk,.tree,.gz"
            className="hidden"
            aria-label="Load a sequence file"
            onChange={(event) => {
              void load(event.target.files?.[0]);
              event.target.value = '';
            }}
          />
          {file ? (
            <LoadedPanel loaded={file} onRemove={() => { setFile(null); setMessage(''); }} removeLabel="Remove File" />
          ) : (
            <div className="flex flex-col items-start gap-3 rounded-md border border-rule bg-card p-4">
              <Button variant="primary" onClick={() => fileInput.current?.click()}>Choose a File…</Button>
              <p className="text-sm text-ink-soft text-pretty">
                Or drop a file here. FASTA, GenBank, VCF, Newick and plain text work, and so does gzip (.gz). Files are read in
                the background, so large ones are fine.
              </p>
            </div>
          )}
          <RecentFiles current={file} onPick={(recent) => void pick(recent)} />
        </>
      )}

      {mode === 'url' && (
        <>
          <form onSubmit={(event) => void loadUrl(event)} className="rounded-md border border-rule bg-card p-3">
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
          <form onSubmit={(event) => void loadNcbi(event)} className="mt-3 rounded-md border border-rule bg-card p-3">
            <label htmlFor={`${id}-ncbi-field`} className="text-sm font-medium">NCBI accession</label>
            <div className="mt-1.5 flex flex-wrap gap-2">
              <input
                id={`${id}-ncbi-field`}
                name="accession"
                type="text"
                required
                value={accessions}
                onChange={(event) => setAccessions(event.target.value)}
                autoComplete="off"
                spellCheck={false}
                placeholder="NC_012920.1, or several separated by spaces"
                className="min-w-0 flex-1 rounded-md border border-rule bg-paper px-3 py-2 font-mono text-sm"
              />
              <label htmlFor={`${id}-ncbi-format`} className="sr-only">Format</label>
              <select
                id={`${id}-ncbi-format`}
                name="ncbiFormat"
                value={ncbiFormat}
                onChange={(event) => setNcbiFormat(event.target.value as NcbiFormat)}
                className="rounded-md border border-rule bg-paper px-2 py-2 text-sm"
              >
                <option value="fasta">FASTA</option>
                <option value="genbank">GenBank</option>
              </select>
              <Button type="submit" variant="primary" disabled={fetching || !accessions.trim()}>
                {fetching ? 'Fetching…' : 'Fetch from NCBI'}
              </Button>
            </div>
            <p className="mt-2 text-sm text-ink-soft text-pretty">
              Nucleotide and protein accessions both work (up to {MAX_ACCESSIONS} at once). Your browser asks NCBI
              directly, so NCBI sees the request and the accessions.
            </p>
          </form>
          {fetched && (
            <div className="mt-3">
              <LoadedPanel loaded={fetched} onRemove={() => { setFetched(null); setMessage(''); }} removeLabel="Remove Download" />
            </div>
          )}
          <RecentFiles current={fetched} onPick={(recent) => void pick(recent)} />
        </>
      )}

      {mode !== 'paste' && text.trim() !== '' && (
        <p className="mt-2 text-sm text-ink-soft">Your pasted text is kept. Choose Paste to use it again.</p>
      )}
      <p role="status" className="mt-1 min-h-5 text-sm text-danger">{message}</p>
    </div>
  );
}
