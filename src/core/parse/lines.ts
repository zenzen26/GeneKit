export async function* iterateStream<T>(stream: ReadableStream<T>): AsyncGenerator<T> {
  const reader = stream.getReader();
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return;
      yield value;
    }
  } finally {
    await reader.cancel().catch(() => undefined);
  }
}

export async function* streamLines(chunks: AsyncIterable<string>): AsyncGenerator<string> {
  let tail = '';
  for await (const chunk of chunks) {
    const lines = (tail + chunk).split(/\r?\n/);
    tail = lines.pop() ?? '';
    yield* lines;
  }
  if (tail) yield tail;
}

export function fileLines(file: Blob): AsyncGenerator<string> {
  return streamLines(iterateStream(file.stream().pipeThrough(new TextDecoderStream())));
}
