import { TOOL_INFOS, getToolInfo } from '../tools/catalog';
import { defaultOptions, effectiveOutput, kindsConnect, type Kind, type OptionValue, type Options, type ToolInfo } from '../tools/types';
import type { Step } from './runner';

/** Longest custom workflow. */
export const MAX_STEPS = 10;

/** What the last of these steps gives, following "same" (Clean Sequence) back to the step before it. */
export function chainOutput(steps: readonly Step[]): Kind | undefined {
  let kind: Kind | undefined;
  for (const step of steps) {
    const tool = getToolInfo(step.toolId);
    if (tool) kind = effectiveOutput(tool, kind);
  }
  return kind;
}

/** The tools that can come next: any tool first, then those that take what the chain so far gives. */
export function compatibleTools(steps: readonly Step[] = []): ToolInfo[] {
  const kind = chainOutput(steps);
  return kind === undefined ? [...TOOL_INFOS] : TOOL_INFOS.filter((tool) => kindsConnect(kind, tool.input));
}

/** Only the options that differ from the tool's defaults, so links stay short. */
export function changedOptions(tool: ToolInfo, options: Options | undefined): Options {
  const defaults = defaultOptions(tool);
  return Object.fromEntries(Object.entries(options ?? {}).filter(([key, value]) => key in defaults && defaults[key] !== value));
}

function toBase64Url(text: string): string {
  let binary = '';
  for (const byte of new TextEncoder().encode(text)) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(text: string): string {
  const binary = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
  return new TextDecoder().decode(Uint8Array.from(binary, (char) => char.charCodeAt(0)));
}

/** A workflow as a URL-safe string: each step is a tool id, or [tool id, changed options]. */
export function encodeSteps(steps: readonly Step[]): string {
  const compact = steps.map((step) => {
    const tool = getToolInfo(step.toolId);
    const changed = tool ? changedOptions(tool, step.options) : {};
    return Object.keys(changed).length > 0 ? [step.toolId, changed] : step.toolId;
  });
  return toBase64Url(JSON.stringify(compact));
}

export class WorkflowLinkError extends Error {}

/** Keeps an option only when the tool has it and the value fits it; anything else falls back to the default. */
function validOption(tool: ToolInfo, key: string, value: unknown): value is OptionValue {
  const option = tool.options?.find((candidate) => candidate.id === key);
  if (!option) return false;
  if (option.type === 'checkbox') return typeof value === 'boolean';
  if (option.type === 'number') return typeof value === 'number' && Number.isFinite(value) && value >= option.min && value <= option.max;
  if (option.type === 'select') return typeof value === 'string' && option.choices.some((choice) => choice.value === value);
  return typeof value === 'string' && value.length <= 1000;
}

/** Reads a workflow from a link. Throws a WorkflowLinkError when the link is damaged or names an unknown tool. */
export function decodeSteps(text: string): Step[] {
  let compact: unknown;
  try {
    compact = JSON.parse(fromBase64Url(text));
  } catch {
    throw new WorkflowLinkError('This workflow link is damaged. Build the workflow again, or ask for a new link.');
  }
  if (!Array.isArray(compact) || compact.length > MAX_STEPS) throw new WorkflowLinkError('This workflow link is damaged. Build the workflow again, or ask for a new link.');
  return compact.map((entry): Step => {
    const [toolId, options] = Array.isArray(entry) ? entry : [entry, undefined];
    const tool = typeof toolId === 'string' ? getToolInfo(toolId) : undefined;
    if (!tool) throw new WorkflowLinkError(`This workflow uses a tool GeneKit does not have (${String(toolId)}).`);
    const kept = options && typeof options === 'object' ? Object.entries(options).filter(([key, value]) => validOption(tool, key, value)) : [];
    return kept.length > 0 ? { toolId: tool.id, options: Object.fromEntries(kept) as Options } : { toolId: tool.id };
  });
}
