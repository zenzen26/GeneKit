/** Saves text or a Blob as a file through a temporary link. */
export function downloadFile(body: string | Blob, fileName: string, type = 'text/plain') {
  const url = URL.createObjectURL(typeof body === 'string' ? new Blob([body], { type }) : body);
  Object.assign(document.createElement('a'), { href: url, download: fileName }).click();
  URL.revokeObjectURL(url);
}
