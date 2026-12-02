import { openText } from './openLines';

export interface TextPreview {
  text: string;
  /** True when the file continues past the preview. */
  truncated: boolean;
}

/** The start of a (possibly gzipped) file as text, stopping early so a huge file is not read just to look at it. */
export async function readPreview(file: Blob, { maxChars = 4000, maxLines = 40 } = {}): Promise<TextPreview> {
  const { chunks } = await openText(file);
  let text = '';
  for await (const chunk of chunks) {
    text += chunk;
    const lines = text.split('\n');
    if (lines.length > maxLines) return { text: lines.slice(0, maxLines).join('\n'), truncated: true };
    if (text.length > maxChars) return { text: text.slice(0, maxChars), truncated: true };
  }
  return { text, truncated: false };
}
