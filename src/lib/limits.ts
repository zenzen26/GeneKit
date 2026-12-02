export const MAX_INPUT_BYTES = 25 * 1024 * 1024;

export const formatBytes = (bytes: number) => `${Math.round(bytes / 1024 / 1024)} MB`;
