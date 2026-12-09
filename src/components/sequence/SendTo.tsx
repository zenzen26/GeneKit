import { useId } from 'react';
import type { ToolResult } from '../../lib/toolResult';
import { CATEGORIES, TOOL_INFOS } from '../../tools/catalog';
import { kindsConnect, type Kind } from '../../tools/types';
import { useInputSources } from './useInputSources';

const PREVIEW_LINES = 40;

/**
 * "Send to…": makes this output the input of another tool and opens it. A short output goes in as pasted text; a long
 * one (only partly shown) goes in as a file, so nothing is lost. Only tools that take this kind of output are listed.
 */
export function SendTo({ result, kind, name }: { result: ToolResult; kind: Kind; name: string }) {
  const id = useId();
  const { setMode, setText, setFile } = useInputSources();
  const targets = TOOL_INFOS.filter((tool) => kindsConnect(kind, tool.input));
  if (targets.length === 0) return null;

  function send(toolId: string) {
    if (!toolId) return;
    if (result.truncated && typeof result.source !== 'string') {
      const preview = result.preview.split('\n').slice(0, PREVIEW_LINES).join('\n');
      setFile({ name: `${name}.txt`, size: result.source.size, blob: result.source, preview, previewTruncated: true });
      setMode('file');
    } else {
      setText(result.preview);
      setMode('paste');
    }
    window.location.hash = `#/tools/${toolId}`;
  }

  return (
    <label htmlFor={id} className="flex items-center gap-1.5 text-sm">
      <span className="sr-only">Send this output to another tool</span>
      <select
        id={id}
        name="sendTo"
        value=""
        onChange={(event) => send(event.target.value)}
        className="rounded-md border border-rule bg-card px-2 py-1.5 text-ink"
      >
        <option value="">Send to…</option>
        {CATEGORIES.map((category) => {
          const inCategory = targets.filter((tool) => tool.category === category);
          return inCategory.length > 0 ? (
            <optgroup key={category} label={category}>
              {inCategory.map((tool) => <option key={tool.id} value={tool.id}>{tool.name}</option>)}
            </optgroup>
          ) : null;
        })}
      </select>
    </label>
  );
}
