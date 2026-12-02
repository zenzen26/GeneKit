/** What a tool produced, ready to show: a preview for the page, and the full text for copy and download. */
export interface ToolResult {
  preview: string;
  characters: number;
  truncated: boolean;
  /** The full output. A Blob when it came from the background worker, so it never has to be one giant string again. */
  source: string | Blob;
}

/** Longest output shown on the page. A browser cannot lay out much more than this without freezing. */
export const PREVIEW_CHARS = 200_000;

export function toResult(output: string): ToolResult {
  const truncated = output.length > PREVIEW_CHARS;
  return { preview: truncated ? output.slice(0, PREVIEW_CHARS) : output, characters: output.length, truncated, source: output };
}

export async function resultText(result: ToolResult): Promise<string> {
  return typeof result.source === 'string' ? result.source : result.source.text();
}
