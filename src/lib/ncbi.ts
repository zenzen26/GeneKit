/**
 * Fetching sequences from NCBI by accession, through the E-utilities efetch service. NCBI allows these requests from
 * any website (CORS), so the browser asks NCBI directly; GeneKit has no server in between.
 * https://www.ncbi.nlm.nih.gov/books/NBK25499/
 */

export type NcbiFormat = 'fasta' | 'genbank';
export type NcbiDatabase = 'nuccore' | 'protein';

/** At most this many accessions in one request, to stay well inside NCBI's limits for anonymous use. */
export const MAX_ACCESSIONS = 20;

const ACCESSION = /^[A-Z]{1,6}_?[0-9]{3,12}(\.[0-9]{1,3})?$/;
/** RefSeq proteins (NP_, XP_, YP_, WP_, AP_) and GenBank/ENA/DDBJ proteins (three letters, five or seven digits). */
const PROTEIN = /^((NP|XP|YP|WP|AP)_[0-9]+|[A-Z]{3}[0-9]{5}([0-9]{2})?)(\.[0-9]+)?$/;

export class NcbiError extends Error {}

/** Splits text into accessions (by spaces, commas or semicolons), uppercased, without repeats. */
export function parseAccessions(text: string): string[] {
  const accessions = [...new Set(text.split(/[\s,;]+/).filter(Boolean).map((item) => item.toUpperCase()))];
  if (accessions.length === 0) throw new NcbiError('Enter an accession, such as NC_012920.1.');
  const bad = accessions.filter((item) => !ACCESSION.test(item));
  if (bad.length > 0) {
    throw new NcbiError(`${bad.slice(0, 3).join(', ')} ${bad.length === 1 ? 'does not look like an accession' : 'do not look like accessions'}. Accessions look like NC_012920.1, NM_000546 or AY123456.`);
  }
  if (accessions.length > MAX_ACCESSIONS) throw new NcbiError(`Fetch up to ${MAX_ACCESSIONS} accessions at a time.`);
  return accessions;
}

/** The message for an HTTP error from efetch. NCBI answers 400 for an accession it has no record of. */
export function ncbiHttpProblem(status: number, accessions: readonly string[]): string {
  if (status === 400 || status === 404) {
    return `NCBI has no record for ${accessions.length === 1 ? accessions[0] : 'at least one of these accessions'}. Check the spelling and the version number (the part after the dot).`;
  }
  if (status === 429) return 'NCBI is limiting requests right now. Wait a few seconds and try again.';
  return `NCBI responded with an error (${status}). Try again later.`;
}

export const databaseOf = (accession: string): NcbiDatabase => (PROTEIN.test(accession) ? 'protein' : 'nuccore');

/** The efetch URL for some accessions, all from one database. */
export function efetchUrl(accessions: readonly string[], format: NcbiFormat): string {
  const databases = new Set(accessions.map(databaseOf));
  if (databases.size > 1) throw new NcbiError('These mix nucleotide and protein accessions. Fetch each kind separately.');
  const params = new URLSearchParams({
    db: [...databases][0],
    id: accessions.join(','),
    rettype: format === 'genbank' ? 'gb' : 'fasta',
    retmode: 'text',
    tool: 'genekit',
  });
  return `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?${params}`;
}

export function fileNameFor(accessions: readonly string[], format: NcbiFormat): string {
  const base = accessions.length === 1 ? accessions[0] : `${accessions[0]}-and-${accessions.length - 1}-more`;
  return `${base}.${format === 'genbank' ? 'gb' : 'fasta'}`;
}

/**
 * NCBI reports an unknown accession with status 200 and an "Error: …" body, sometimes with its letters spaced out,
 * so the start of the reply is checked. Returns null when it looks like sequence data.
 */
export function ncbiProblem(start: string): string | null {
  const text = start.trimStart();
  if (!text) return 'NCBI returned nothing for these accessions. Check that they exist.';
  if (text.startsWith('>') || text.startsWith('LOCUS')) return null;
  const message = text.split('\n')[0].replace(/(\S) (?=\S( |$))/g, '$1').replace(/\s+/g, ' ').trim();
  return `NCBI could not return these accessions (${message.slice(0, 160)}). Check the spelling and the version number.`;
}
