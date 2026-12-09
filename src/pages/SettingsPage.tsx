import { useEffect, useState } from 'react';
import { clearLoadedInputs } from '../components/sequence/useInputSources';
import { Button } from '../components/ui/Button';
import { formatSize } from '../lib/format';
import { MAX_RECENT_FILES, recentFiles, storageWarning, useRecentFiles } from '../lib/recentFiles';

/** What the browser says this site uses and may use, when it says (navigator.storage.estimate). */
function useStorageEstimate(deps: unknown) {
  const [estimate, setEstimate] = useState<{ usage: number; quota: number } | null>(null);
  useEffect(() => {
    let live = true;
    navigator.storage?.estimate?.().then(
      ({ usage, quota }) => live && usage !== undefined && quota !== undefined && setEstimate({ usage, quota }),
      () => {},
    );
    return () => {
      live = false;
    };
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- re-read the estimate whenever the kept files change
  }, [deps]);
  return estimate;
}

const dateFormat = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' });

export default function SettingsPage() {
  const { files, saved, ready } = useRecentFiles();
  const [status, setStatus] = useState('');
  const total = files.reduce((sum, file) => sum + file.size, 0);
  const warning = storageWarning(files, saved);
  const estimate = useStorageEstimate(files);

  async function clearAll() {
    await recentFiles.clear();
    clearLoadedInputs();
    setStatus('All local files were cleared.');
  }

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>

      <section aria-labelledby="local-files" className="mt-6">
        <h2 id="local-files" className="text-lg font-semibold tracking-tight">Local Files</h2>
        <p className="mt-1 text-ink-soft text-pretty">
          The last {MAX_RECENT_FILES} files you loaded or fetched from a URL are kept in this browser, so you can pick them
          again on any tool without loading them again. They stay on this computer only and are never uploaded.
          {saved ? ' They remain after a reload until you remove them.' : ' This browser would not store them, so they are kept only until the page is closed or reloaded.'}
        </p>

        <div className="mt-4 rounded-md border border-rule bg-card">
          {!ready ? (
            <p className="p-3 text-sm text-ink-soft">Loading…</p>
          ) : files.length === 0 ? (
            <p className="p-3 text-sm text-ink-soft">No files are kept.</p>
          ) : (
            <ul>
              {files.map((file) => (
                <li key={file.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-rule p-3 last:border-b-0">
                  <div className="min-w-0 text-sm">
                    <p className="font-medium break-all">{file.name}</p>
                    <p className="text-ink-soft break-all">
                      {formatSize(file.size)} · {file.source === 'url' ? (file.url ?? 'from a URL') : 'from this computer'} · last used {dateFormat.format(file.addedAt)}
                    </p>
                  </div>
                  <Button onClick={() => void recentFiles.remove(file.id)} aria-label={`Remove ${file.name}`}>Remove</Button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-3">
          <Button onClick={() => void clearAll()} disabled={files.length === 0}>Clear All Local Files</Button>
          {files.length > 0 && <span className="text-sm text-ink-soft">{files.length} {files.length === 1 ? 'file' : 'files'}, {formatSize(total)} in all</span>}
          <span role="status" className="text-sm text-ink-soft">{status}</span>
        </div>
        {warning && <p role="note" className="mt-3 rounded-md border border-danger/40 bg-danger/5 p-3 text-sm text-danger text-pretty">{warning}</p>}
        {estimate && (
          <p className="mt-3 text-sm text-ink-soft">
            The browser reports this site using {formatSize(estimate.usage)} of the {formatSize(estimate.quota)} it allows here.
          </p>
        )}
      </section>
    </>
  );
}
