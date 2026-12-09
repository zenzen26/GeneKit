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

describe('storage warning', () => {
  it('stays quiet for small files', async () => {
    const { storageWarning } = await import('../../src/lib/recentFiles');
    expect(storageWarning([{ name: 'a.fa', size: 5_000_000 }], true)).toBeNull();
  });

  it('names a large file and the disk space used, and says how to remove it', async () => {
    const { storageWarning, LARGE_FILE_BYTES } = await import('../../src/lib/recentFiles');
    const warning = storageWarning([{ name: 'reads.fq.gz', size: 2 * LARGE_FILE_BYTES }, { name: 'a.fa', size: 1024 }], true)!;
    expect(warning).toMatch(/reads\.fq\.gz is 200 MB/);
    expect(warning).toMatch(/disk space/);
    expect(warning).toMatch(/Settings → Local Files/);
  });

  it('warns about the total once it passes 1 GB, and not when nothing is saved to disk', async () => {
    const { storageWarning } = await import('../../src/lib/recentFiles');
    const files = Array.from({ length: 5 }, (_, i) => ({ name: `f${i}`, size: 450 * 1024 * 1024 }));
    expect(storageWarning(files, true)).toMatch(/2\.2 GB of disk space .*5 of them are over 100 MB/);
    expect(storageWarning(files, false)).toBeNull();
  });
});

describe('keeping URLs without their secrets', () => {
  it('drops the query, fragment and any user:password from a kept URL', async () => {
    const { stripSecrets } = await import('../../src/lib/recentFiles');
    expect(stripSecrets('https://bucket.s3.amazonaws.com/data/reads.fq.gz?X-Amz-Signature=abc&X-Amz-Expires=600')).toBe('https://bucket.s3.amazonaws.com/data/reads.fq.gz');
    expect(stripSecrets('https://me:secret@example.org/a.fa#part')).toBe('https://example.org/a.fa');
    expect(stripSecrets('not a url')).toBe('not a url');
  });

  it('never stores the token, and cleans files kept before this existed', async () => {
    const backend = memoryBackend();
    const store = createRecentFiles(backend);
    await store.add({ name: 'reads.fq', size: 3, source: 'url', url: 'https://host/reads.fq?token=s3cr3t', blob: new Blob(['abc']) });
    expect(JSON.stringify((await backend.getAll()).map((f) => f.url))).not.toContain('s3cr3t');
    expect(store.get().files[0].url).toBe('https://host/reads.fq');

    const old = memoryBackend();
    await old.put({ id: 'x', name: 'old.fa', size: 1, source: 'url', url: 'https://host/old.fa?sig=leaky', addedAt: 1, blob: new Blob(['a']) });
    const later = createRecentFiles(old);
    await later.load();
    expect(later.get().files[0].url).toBe('https://host/old.fa');
    expect((await old.getAll())[0].url).toBe('https://host/old.fa');
  });
});
