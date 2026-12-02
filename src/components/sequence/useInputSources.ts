import { useState } from 'react';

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

/**
 * Keeps the pasted text, the loaded file and the fetched URL as three separate slots. Switching between them only
 * changes which one is used, so nothing the person typed or loaded is thrown away.
 */
export function useInputSources() {
  const [mode, setMode] = useState<InputMode>('paste');
  const [text, setText] = useState('');
  const [file, setFile] = useState<LoadedInput | null>(null);
  const [url, setUrl] = useState<LoadedInput | null>(null);

  const loaded = mode === 'file' ? file : mode === 'url' ? url : null;
  const active: ActiveInput = mode === 'paste' ? { kind: 'text', text } : loaded ? { kind: 'blob', loaded } : null;

  return { mode, setMode, text, setText, file, setFile, url, setUrl, active };
}

export type InputSources = ReturnType<typeof useInputSources>;

export const hasInput = (active: ActiveInput): boolean => (active?.kind === 'text' ? active.text.trim() !== '' : active !== null);
