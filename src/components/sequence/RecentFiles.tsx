import { formatSize } from '../../lib/format';
import { storageWarning, useRecentFiles, type RecentFile } from '../../lib/recentFiles';

/** The files kept in this browser, to pick one again without loading it. Shows nothing when there are none. */
export function RecentFiles({ current, onPick }: { current: { name: string; size: number } | null; onPick(file: RecentFile): void }) {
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
