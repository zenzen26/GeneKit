import { describe, expect, it } from 'vitest';
import { TOOL_INFOS } from '../../src/tools/catalog';
import { ORPHAN_CODE, TOOLS, getTool } from '../../src/tools/registry';

describe('tool registration', () => {
  it('has code for every tool in the catalog, and no code file without a tool', () => {
    expect(TOOLS.map((tool) => tool.id)).toEqual(TOOL_INFOS.map((tool) => tool.id));
    expect(ORPHAN_CODE).toEqual([]);
    expect(new Set(TOOL_INFOS.map((tool) => tool.id)).size).toBe(TOOL_INFOS.length);
  });

  // A copy-paste slip such as translate.ts loading './transcribe.run' would pass every other test, because the
  // tests and the worker use the registry while the pages use load().
  it.each(TOOL_INFOS.map((tool) => [tool.id, tool] as const))('%s: load() reaches the same code as the registry', async (id, tool) => {
    const loaded = await tool.load();
    expect(loaded.run).toBe(getTool(id)!.run);
    expect(loaded.runBatch).toBe(getTool(id)!.runBatch);
    expect(loaded.startStream).toBe(getTool(id)!.startStream);
  });
});
