/**
 * Every tool with its code, loaded up front. For the background worker and the tests; the pages use catalog.ts
 * so they download a tool's code only when it runs.
 *
 * The code comes from the `<id>.run.ts` files themselves (found by import.meta.glob), so there is no second list to
 * keep in step with each tool's `load()`. tests/tools/registry.test.ts checks that both reach the same module.
 */
import { TOOL_INFOS } from './catalog';
import type { StartStream, Tool, ToolRun } from './types';

interface ToolCode {
  run: ToolRun;
  runBatch?: ToolRun;
  startStream?: StartStream;
}

const MODULES = import.meta.glob<ToolCode>('./*.run.ts', { eager: true });
const CODE = new Map(Object.entries(MODULES).map(([path, code]) => [path.slice('./'.length, -'.run.ts'.length), code]));

export const TOOLS: readonly Tool[] = TOOL_INFOS.map((tool) => {
  const code = CODE.get(tool.id);
  if (!code) throw new Error(`Tool "${tool.id}" has no ${tool.id}.run.ts file.`);
  return { ...tool, run: code.run, runBatch: code.runBatch, startStream: code.startStream };
});

/** Code files with no tool in the catalog (should be none). */
export const ORPHAN_CODE = [...CODE.keys()].filter((id) => !TOOL_INFOS.some((tool) => tool.id === id));

export { CATEGORIES } from './catalog';

const byId = new Map(TOOLS.map((tool) => [tool.id, tool]));

export const getTool = (id: string): Tool | undefined => byId.get(id);
