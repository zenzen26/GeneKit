import { useEffect, useSyncExternalStore } from 'react';

/** How many loaded files are kept to pick again. Loading a sixth drops the oldest. */
export const MAX_RECENT_FILES = 5;

/** A kept file this big, or kept files this big in all, earn a warning about the disk space they take. */
export const LARGE_FILE_BYTES = 100 * 1024 * 1024;
export const LARGE_TOTAL_BYTES = 1024 * 1024 * 1024;

const megabytes = (bytes: number) => (bytes >= LARGE_TOTAL_BYTES ? `${(bytes / LARGE_TOTAL_BYTES).toFixed(1)} GB` : `${Math.round(bytes / 1024 / 1024)} MB`);

/**
 * There is no cap on what is kept, so large files are called out: they sit in the browser's storage on this
 * computer, as big as the files themselves, until removed. Null when nothing is large, or when nothing is saved.
 */
export function storageWarning(files: readonly Pick<RecentFile, 'name' | 'size'>[], saved: boolean): string | null {
  const total = files.reduce((sum, file) => sum + file.size, 0);
  const large = files.filter((file) => file.size >= LARGE_FILE_BYTES);
  // Unsaved files are only references to files on disk (or downloads the browser holds), gone on reload: no disk is used.
  if (!saved || (large.length === 0 && total < LARGE_TOTAL_BYTES)) return null;
  const which = large.length === 1 ? `${large[0].name} is ${megabytes(large[0].size)}` : `${large.length} of them are over ${megabytes(LARGE_FILE_BYTES)}`;
  return `Kept files use ${megabytes(total)} of disk space on this computer (${which}). They stay until you remove them in Settings → Local Files. If the browser runs out of room for this site, new files are kept only until the page is closed.`;
}

/**
 * The part of a URL that is safe to keep: no query (?token=…, signed-URL signatures), no fragment and no
 * user:password@. Signed download links carry their secret in the query, and kept files outlive the visit, so on a
 * shared computer the next person could reuse it. Text that is not a URL comes back unchanged.
 */
export function stripSecrets(url: string): string {
  try {
    const parsed = new URL(url);
    parsed.search = '';
    parsed.hash = '';
    parsed.username = '';
    parsed.password = '';
    return parsed.toString();
  } catch {
    return url;
  }
}

export interface RecentFile {
  id: string;
  name: string;
  size: number;
  /** Where it came from: a file on this computer, or a URL. */
  source: 'file' | 'url';
  url?: string;
  addedAt: number;
  blob: Blob;
}

/** Where the files are kept. IndexedDB in the browser; an in-memory stand-in in tests or when IndexedDB fails. */
export interface RecentFileBackend {
  getAll(): Promise<RecentFile[]>;
  put(file: RecentFile): Promise<void>;
  delete(id: string): Promise<void>;
  clear(): Promise<void>;
}

export function memoryBackend(): RecentFileBackend {
  const files = new Map<string, RecentFile>();
  return {
    getAll: async () => [...files.values()],
    put: async (file) => void files.set(file.id, file),
    delete: async (id) => void files.delete(id),
    clear: async () => files.clear(),
  };
}

const DB_NAME = 'genekit';
const STORE = 'recent-files';

function done<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export function indexedDbBackend(): RecentFileBackend {
  let db: Promise<IDBDatabase> | null = null;
  const open = () =>
    (db ??= new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' });
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    }));
  const store = async (mode: IDBTransactionMode) => (await open()).transaction(STORE, mode).objectStore(STORE);
  return {
    getAll: async () => (await done((await store('readonly')).getAll())) as RecentFile[],
    put: async (file) => void (await done((await store('readwrite')).put(file))),
    delete: async (id) => void (await done((await store('readwrite')).delete(id))),
    clear: async () => void (await done((await store('readwrite')).clear())),
  };
}

export interface RecentFilesState {
  files: RecentFile[];
  /** False when the files could not be saved in the browser (kept for this visit only). */
  saved: boolean;
  ready: boolean;
}

/**
 * The recently loaded files, newest first, at most MAX_RECENT_FILES. Kept in the browser (IndexedDB) so they survive
 * a reload; nothing is uploaded. If the browser refuses (private mode, storage full), they are kept in memory instead.
 */
export function createRecentFiles(backend: RecentFileBackend) {
  let state: RecentFilesState = { files: [], saved: true, ready: false };
  let loading: Promise<void> | null = null;
  let active = backend;
  const listeners = new Set<() => void>();
  const set = (next: Partial<RecentFilesState>) => {
    state = { ...state, ...next };
    for (const listener of listeners) listener();
  };
  const sorted = (files: RecentFile[]) => [...files].sort((a, b) => b.addedAt - a.addedAt);

  /** Falls back to memory for the rest of the visit, keeping what is already listed. */
  async function fallBack(files: RecentFile[]) {
    active = memoryBackend();
    for (const file of files) await active.put(file);
    set({ saved: false });
  }

  async function run<T>(action: (b: RecentFileBackend) => Promise<T>): Promise<T> {
    try {
      return await action(active);
    } catch {
      await fallBack(state.files);
      return action(active);
    }
  }

  const store = {
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    get: () => state,
    load() {
      loading ??= (async () => {
        try {
          const stored = await active.getAll();
          // Files kept before secrets were stripped: clean their URLs and save them back.
          const cleaned = stored.map((file) => (file.url === undefined || stripSecrets(file.url) === file.url ? file : { ...file, url: stripSecrets(file.url) }));
          for (const [i, file] of cleaned.entries()) if (file !== stored[i]) await active.put(file);
          set({ files: sorted(cleaned).slice(0, MAX_RECENT_FILES), ready: true });
        } catch {
          await fallBack([]);
          set({ ready: true });
        }
      })();
      return loading;
    },
    /** Adds a file at the top. The same file loaded again (same name, size and URL) moves to the top instead. */
    async add(added: Omit<RecentFile, 'id' | 'addedAt'>): Promise<RecentFile> {
      const entry = added.url === undefined ? added : { ...added, url: stripSecrets(added.url) };
      await store.load();
      const same = state.files.find((file) => file.name === entry.name && file.size === entry.size && file.url === entry.url);
      const file: RecentFile = { ...entry, id: same?.id ?? `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, addedAt: Math.max(Date.now(), (state.files[0]?.addedAt ?? 0) + 1) };
      const files = sorted([file, ...state.files.filter((f) => f.id !== file.id)]);
      const dropped = files.slice(MAX_RECENT_FILES);
      set({ files: files.slice(0, MAX_RECENT_FILES) });
      await run((b) => b.put(file));
      for (const old of dropped) await run((b) => b.delete(old.id));
      return file;
    },
    async remove(id: string) {
      set({ files: state.files.filter((file) => file.id !== id) });
      await run((b) => b.delete(id));
    },
    async clear() {
      set({ files: [] });
      await run((b) => b.clear());
    },
  };
  return store;
}

const hasIndexedDb = typeof indexedDB !== 'undefined';
export const recentFiles = createRecentFiles(hasIndexedDb ? indexedDbBackend() : memoryBackend());

export function useRecentFiles() {
  const state = useSyncExternalStore(recentFiles.subscribe, recentFiles.get);
  useEffect(() => void recentFiles.load(), []);
  return state;
}
