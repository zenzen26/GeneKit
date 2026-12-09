import { describe, expect, it } from 'vitest';
import { databaseOf, efetchUrl, fileNameFor, MAX_ACCESSIONS, ncbiProblem, parseAccessions } from '../../src/lib/ncbi';

describe('NCBI accessions', () => {
  it('splits, uppercases and de-duplicates', () => {
    expect(parseAccessions(' nc_012920.1, NM_000546;\nnc_012920.1 AY123456 ')).toEqual(['NC_012920.1', 'NM_000546', 'AY123456']);
  });

  it('refuses things that are not accessions, and too many at once', () => {
    expect(() => parseAccessions('')).toThrow(/Enter an accession/);
    expect(() => parseAccessions('ATGCATGC')).toThrow(/does not look like an accession/);
    expect(() => parseAccessions('https://example.org/x.fa')).toThrow(/does not look like/);
    const many = Array.from({ length: MAX_ACCESSIONS + 1 }, (_, i) => `NM_${String(i).padStart(6, '0')}`).join(' ');
    expect(() => parseAccessions(many)).toThrow(/up to 20/);
  });

  it('tells protein accessions from nucleotide ones', () => {
    for (const protein of ['NP_000537.3', 'XP_011520.1', 'YP_003024026.1', 'WP_000001.1', 'AAA12345', 'CAB1234567.1']) expect(databaseOf(protein), protein).toBe('protein');
    for (const nucleotide of ['NC_012920.1', 'NM_000546.6', 'NG_017013', 'XM_005257', 'AY123456', 'U00096.3', 'CP000001']) expect(databaseOf(nucleotide), nucleotide).toBe('nuccore');
  });

  it('builds the efetch URL, and refuses a mix of protein and nucleotide', () => {
    const url = new URL(efetchUrl(['NC_012920.1', 'NM_000546'], 'genbank'));
    expect(url.origin + url.pathname).toBe('https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi');
    expect(Object.fromEntries(url.searchParams)).toEqual({ db: 'nuccore', id: 'NC_012920.1,NM_000546', rettype: 'gb', retmode: 'text', tool: 'genekit' });
    expect(new URL(efetchUrl(['NP_000537.3'], 'fasta')).searchParams.get('db')).toBe('protein');
    expect(() => efetchUrl(['NC_012920.1', 'NP_000537.3'], 'fasta')).toThrow(/mix nucleotide and protein/);
  });

  it('names the file after the accessions', () => {
    expect(fileNameFor(['NC_012920.1'], 'fasta')).toBe('NC_012920.1.fasta');
    expect(fileNameFor(['A', 'B', 'C'], 'genbank')).toBe('A-and-2-more.gb');
  });

  it('spots NCBI error replies, including the spaced-out ones', () => {
    expect(ncbiProblem('>NC_012920.1 Homo sapiens\nGATC')).toBeNull();
    expect(ncbiProblem('LOCUS       NC_012920')).toBeNull();
    expect(ncbiProblem('Error: F a i l e d  t o  u n d e r s t a n d  i d :  N O T R E A L 9 9 9 \n')).toMatch(/Failed to understand id: NOTREAL999/);
    expect(ncbiProblem('\n\n')).toMatch(/returned nothing/);
  });
});

describe('NCBI HTTP errors', () => {
  it('explains a missing record, rate limiting and other failures', async () => {
    const { ncbiHttpProblem } = await import('../../src/lib/ncbi');
    expect(ncbiHttpProblem(400, ['NC_999999.1'])).toMatch(/NCBI has no record for NC_999999\.1/);
    expect(ncbiHttpProblem(400, ['A', 'B'])).toMatch(/at least one of these accessions/);
    expect(ncbiHttpProblem(429, ['A'])).toMatch(/limiting requests/);
    expect(ncbiHttpProblem(502, ['A'])).toMatch(/\(502\)/);
  });
});
