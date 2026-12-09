import type { Options } from './types';

/**
 * A small, made-up input for each tool (and any options it needs), for the "Try an Example" button on tool pages.
 * tests/tools/examples.test.ts runs every example through its tool, so they stay valid.
 */
export interface ToolExample {
  input: string;
  options?: Options;
}

// A complete open reading frame (no internal stops) with an EcoRI site (GAATTC) before the stop codon.
const GENE = '>gene1 made-up example\nATGGCCATTGTAATGGGCCGCTGGAAAGGTGCCCGAGGTAGCAACGAATTCTGA\n';
const ALIGNED = '>a\nATGCTAGCTAGGATCGATCA\n>b\nATGCTAGTTAGGATCGTTCA\n>c\nATGCTGGCTAGGATCGATCA\n>d\nATCCTAGCTAGGACCGATGA\n';

const GENBANK = `LOCUS       DEMO0001                  60 bp    DNA     linear   UNK 01-JAN-2026
DEFINITION  Made-up example record.
ACCESSION   DEMO0001
VERSION     DEMO0001.1
SOURCE      .
  ORGANISM  Synthetic organism
            .
FEATURES             Location/Qualifiers
     source          1..60
                     /organism="Synthetic organism"
     gene            4..33
                     /gene="demoA"
     CDS             4..33
                     /gene="demoA"
                     /translation="MAIVMGR*"
ORIGIN
        1 ccgatggcca ttgtaatggg ccgctgaaag ggtgcccgat aggaattcat gcgtacctaa
//
`;

const VCF = [
  '##fileformat=VCFv4.2',
  '##INFO=<ID=DP,Number=1,Type=Integer,Description="Read depth">',
  '##INFO=<ID=AF,Number=A,Type=Float,Description="Allele fraction">',
  '#CHROM\tPOS\tID\tREF\tALT\tQUAL\tFILTER\tINFO',
  'chr1\t1200\trs1\tA\tG\t60\tPASS\tDP=48;AF=0.5',
  'chr1\t5230\t.\tC\tT\t12\tlowq\tDP=9;AF=0.33',
  'chr2\t880\t.\tGA\tG\t75\tPASS\tDP=61;AF=1',
].join('\n');

export const EXAMPLES: Readonly<Record<string, ToolExample>> = {
  'clean-sequence': { input: '  1 atggccattg taatgggccg\n 21 ctgaaagggt gcccgatag\n' },
  'sequence-info': { input: GENE },
  'reverse-complement': { input: GENE },
  transcribe: { input: GENE },
  translate: { input: GENE },
  'reverse-translate': { input: '>protein1 made-up\nMAIVMGR*\n' },
  'six-frame': { input: GENE },
  'orf-finder': { input: GENE, options: { minLength: 5 } },
  'splice-introns': { input: '>gene\nATGGCCATTGTAATGGGCCGCTGAAAGGGTGCCCGATAG\n>intron1\nGTAATGGG\n' },
  'filter-records': {
    input: '>read1 sample A\nATGGCCATTGTAATGGGCCGCTGG\n>read2 sample A\nATGGCC\n>read3 sample B\nATGGCCATTGTAATGGGCCGCTGG\n>read4 sample B\nTTGACCGATGCAATGCAGGTACCA\n',
    options: { minLength: 10, unique: true },
  },
  'hwe-test': { input: 'AA 298, Aa 489, aa 213' },
  'codon-usage': { input: GENE },
  'gc-window': {
    input: `>region made-up\n${'ATATTAAGTATTTAAATAAT'.repeat(6)}${'CGCGGCGCCGCGTCGACGGC'.repeat(6)}${'ATGCATTGACATGCAATGCA'.repeat(6)}\n`,
    options: { window: 60, step: 20 },
  },
  'protein-mass': { input: '>protein1\nMAIVMGRWKGAR\n' },
  'protein-params': {
    input: '>lysozyme\nKVFGRCELAAAMKRHGLDNYRGYSLGNWVCAAKFESNFNTQATNRNTDGSTDYGILQINSRWWCNDGRTPGSRNLCNIPCSALLSSDITASVNCAKKIVSDGNGMNAWVAWRNRCKGTDVQAWIRGCRL\n',
  },
  'find-motif': { input: GENE, options: { pattern: 'GAATTC', mismatches: 1, bothStrands: true } },
  'reverse-palindromes': { input: GENE },
  'restriction-sites': { input: GENE },
  'kmer-counts': { input: GENE },
  'pairwise-alignment': { input: '>first\nGATTACAGATTACA\n>second\nGATCACAGTTACA\n' },
  'hamming-distance': { input: '>a\nGAGCCTACTAACGGGAT\n>b\nCATCGTAATGACGGCCT\n' },
  'ts-tv': { input: '>a\nGCAACGCACAACGAAAACCCTTAGGGACTGGATTATTTCGTGATCGTTGTAGTTATTGGAAGTACGGGCATCAACCCAGTT\n>b\nTTATCTGACAAAGAAAGCCGTCAACGGCTGGATAATTTCGCGATCGTGCTGGTTACTGGCGGTACGAGTGTTCCTTTGGGT\n' },
  'consensus-profile': { input: ALIGNED },
  'melting-temp': { input: '>forward\nAGCGGATAACAATTTCACACAGGA\n>reverse\nGTAAAACGACGGCCAGT\n' },
  'virtual-digest': {
    input: '>mcs made-up\nTTGACGTAAAACGACGGCCAGTGAATTCGAGCTCGGTACCCGGGGATCCTCTAGAGTCGACCTGCAGGCATGCAAGCTTGGCGTCATAGCTGTTTCCTGACCAT\n',
    options: { enzymes: 'EcoRI, HindIII' },
  },
  // M13 forward and reverse primers around a pUC19-style multiple cloning site.
  'in-silico-pcr': {
    input:
      '>template\nTTGACGTAAAACGACGGCCAGTGAATTCGAGCTCGGTACCCGGGGATCCTCTAGAGTCGACCTGCAGGCATGCAAGCTTGGCGTCATAGCTGTTTCCTGACCAT\n>M13 forward\nGTAAAACGACGGCCAGT\n>M13 reverse\nCAGGAAACAGCTATGAC\n',
  },
  'primer-check': { input: '>forward\nAGCGGATAACAATTTCACACAGGA\n' },
  'distance-matrix': { input: ALIGNED },
  'build-tree': { input: ALIGNED },
  'newick-info': { input: '((a:0.1,b:0.2):0.05,(c:0.15,d:0.3):0.1);' },
  'hardy-weinberg': { input: '1/2500' },
  'vcf-viewer': { input: VCF },
  'genbank-convert': { input: GENBANK },
};
