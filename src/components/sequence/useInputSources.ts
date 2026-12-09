import { useSyncExternalStore } from 'react';

export type InputMode = 'paste' | 'file' | 'url';

/** A file or download kept as a Blob, with the start of it for display. */
export interface LoadedInput {
  name: string;
  size: number;
  blob: Blob;
  preview: string;
  previewTruncated: boolean;
}

export type ActiveInput = { kind: 'text'; text: string } | { kind: 'blob'; loaded: LoadedInput } | null;

interface InputState {
  mode: InputMode;
  text: string;
  file: LoadedInput | null;
  url: LoadedInput | null;
  /** The address typed in the From URL box. */
  urlText: string;
}

/**
 * One input for the whole browser tab, shared by every tool and workflow page, so a file loaded for one tool is
 * still there on the next. It lives in memory only: a reload or a new browser tab starts empty, and nothing is
 * stored on disk.
 */
let state: InputState = { mode: 'paste', text: '', file: null, url: null, urlText: '' };
const listeners = new Set<() => void>();

function update(patch: Partial<InputState>) {
  state = { ...state, ...patch };
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Forgets the loaded file and download (pasted text stays), as when the local files are cleared in Settings. */
export const clearLoadedInputs = () => update({ file: null, url: null });

/** For tests: back to an empty input. */
export const resetInputSources = () => update({ mode: 'paste', text: '', file: null, url: null, urlText: '' });

/**
 * Keeps the pasted text, the loaded file and the fetched URL as three separate slots. Switching between them only
 * changes which one is used, so nothing the person typed or loaded is thrown away, and the slots carry over between
 * pages.
 */
export function useInputSources() {
  const { mode, text, file, url, urlText } = useSyncExternalStore(subscribe, () => state);

  const loaded = mode === 'file' ? file : mode === 'url' ? url : null;
  const active: ActiveInput = mode === 'paste' ? { kind: 'text', text } : loaded ? { kind: 'blob', loaded } : null;

  return {
    mode,
    setMode: (next: InputMode) => update({ mode: next }),
    text,
    setText: (next: string) => update({ text: next }),
    file,
    setFile: (next: LoadedInput | null) => update({ file: next }),
    url,
    setUrl: (next: LoadedInput | null) => update({ url: next }),
    urlText,
    setUrlText: (next: string) => update({ urlText: next }),
    active,
  };
}

export type InputSources = ReturnType<typeof useInputSources>;

export const hasInput = (active: ActiveInput): boolean => (active?.kind === 'text' ? active.text.trim() !== '' : active !== null);
