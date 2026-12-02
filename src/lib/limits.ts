/** Longest text pasted or typed into the box. */
export const MAX_INPUT_BYTES = 25 * 1024 * 1024;

/** Largest file or download the tools will take, as stored (compressed if it is gzip). */
export const MAX_LARGE_FILE_BYTES = 500 * 1024 * 1024;

/** Most text, after any decompression, a tool is given. Tools hold the whole text in memory, often several times over. */
export const MAX_LARGE_TEXT_CHARS = 100 * 1024 * 1024;

/** Workflows keep every step's output, so they take less than a single tool. */
export const MAX_WORKFLOW_TEXT_CHARS = 25 * 1024 * 1024;

export const formatBytes = (bytes: number) => `${Math.round(bytes / 1024 / 1024)} MB`;
