import { describe, expect, it } from 'vitest';
import { MAX_RECENT_FILES, createRecentFiles, memoryBackend, type RecentFileBackend } from '../../src/lib/recentFiles';

const entry = (name: string, size = name.length) => ({ name, size, source: 'file' as const, blob: new Blob([name]) });

describe('recent files', () => {
  it('keeps the newest five, newest first, and drops the oldest from storage too', async () => {
    const backend = memoryBackend();
    const store = createRecentFiles(backend);
    for (const name of ['a', 'b', 'c', 'd', 'e', 'f']) await store.add(entry(name));
    expect(MAX_RECENT_FILES).toBe(5);
    expect(store.get().files.map((file) => file.name)).toEqual(['f', 'e', 'd', 'c', 'b']);
    expect((await backend.getAll()).map((file) => file.name).sort()).toEqual(['b', 'c', 'd', 'e', 'f']);
  });

  it('moves the same file loaded again to the top instead of listing it twice', async () => {
    const store = createRecentFiles(memoryBackend());
    await store.add(entry('a.fa'));
    await store.add(entry('b.fa'));
    const again = await store.add(entry('a.fa'));
    expect(store.get().files.map((file) => file.name)).toEqual(['a.fa', 'b.fa']);
    expect(store.get().files[0].id).toBe(again.id);
    await store.add({ ...entry('a.fa'), source: 'url', url: 'https://example.org/a.fa' });
    expect(store.get().files).toHaveLength(3);
  });

  it('removes one file or clears them all', async () => {
    const backend = memoryBackend();
    const store = createRecentFiles(backend);
    const a = await store.add(entry('a'));
    await store.add(entry('b'));
    await store.remove(a.id);
    expect(store.get().files.map((file) => file.name)).toEqual(['b']);
    await store.clear();
    expect(store.get().files).toEqual([]);
    expect(await backend.getAll()).toEqual([]);
  });

  it('lists what an earlier visit saved, newest first', async () => {
    const backend = memoryBackend();
    const first = createRecentFiles(backend);
    await first.add(entry('old'));
    await first.add(entry('new'));
    const later = createRecentFiles(backend);
    await later.load();
    expect(later.get()).toMatchObject({ ready: true, saved: true });
    expect(later.get().files.map((file) => file.name)).toEqual(['new', 'old']);
  });

  it('keeps working in memory when the browser refuses to store files', async () => {
    const refusing: RecentFileBackend = {
      getAll: async () => [],
      put: async () => {
        throw new Error('QuotaExceededError');
      },
      delete: async () => {},
      clear: async () => {},
    };
    const store = createRecentFiles(refusing);
    await store.add(entry('a'));
    await store.add(entry('b'));
    expect(store.get().saved).toBe(false);
    expect(store.get().files.map((file) => file.name)).toEqual(['b', 'a']);
  });

  it('tells subscribers about changes', async () => {
    const store = createRecentFiles(memoryBackend());
    let calls = 0;
    const stop = store.subscribe(() => calls++);
    await store.add(entry('a'));
    stop();
    await store.add(entry('b'));
    expect(calls).toBeGreaterThan(0);
    const before = calls;
    await store.clear();
    expect(calls).toBe(before);
  });
});
