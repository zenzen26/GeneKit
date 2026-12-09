import { describe, expect, it } from 'vitest';
import { getTool } from '../../src/tools/registry';
import { runTool } from '../../src/tools/types';
import { leafDistances, parseNewick } from '../../src/core/phylo/newick';
import { PRESETS } from '../../src/workflows/presets';
import { runRecipe } from '../../src/workflows/runner';

const run = (id: string, input: string, options = {}) => runTool(getTool(id)!, input, options);

describe('six-frame', () => {
  it('lists all six frames', () => {
    const lines = run('six-frame', 'ATGGCCTAA').split('\n');
    expect(lines).toEqual(['Frame +1: MA*', 'Frame +2: WP', 'Frame +3: GL', 'Frame -1: LGH', 'Frame -2: *A', 'Frame -3: RP']);
  });

  it('marks frames that are too short', () => {
    expect(run('six-frame', 'AT')).toContain('Frame +1: (too short)');
  });

  it('labels FASTA records', () => {
    expect(run('six-frame', '>a\nATG\n>b\nTTT')).toContain('# b\nFrame +1: F');
  });
});

describe('orf-finder', () => {
  const orf = `CC${'ATG' + 'AAA'.repeat(34) + 'TAG'}CC`;

  it('outputs proteins as FASTA with coordinates', () => {
    const [header, protein] = run('orf-finder', orf).split('\n');
    expect(header).toBe('>sequence_orf1 +3 3-110 35aa');
    expect(protein).toBe(`M${'K'.repeat(34)}`);
  });

  it('flags ORFs without a stop', () => {
    expect(run('orf-finder', `CC${'ATG' + 'AAA'.repeat(34)}`, { minLength: 10 })).toContain('no stop');
  });

  it('reports when nothing qualifies', () => {
    expect(() => run('orf-finder', orf, { minLength: 500 })).toThrow(/No ORFs found/);
  });

  it('numbers ORFs per FASTA record using the record id', () => {
    expect(run('orf-finder', `>gene1\n${orf}`)).toContain('>gene1_orf1');
  });

  it.each([0, -3, Number.NaN, 1e9])('rejects minimum length %s', (minLength) => {
    expect(() => run('orf-finder', orf, { minLength })).toThrow(/Minimum Length \(aa\) must be a number between/);
  });
});

describe('find-motif', () => {
  it('lists hits with 1-based coordinates', () => {
    expect(run('find-motif', 'TTGAATTCAA', { pattern: 'RAATTY' })).toBe('1 match\nStart\tEnd\tStrand\tMatch\tMismatches\n3\t8\t+\tGAATTC\t0');
  });

  it('says so when there are no matches', () => {
    expect(run('find-motif', 'AAAA', { pattern: 'GC' })).toBe('No matches.');
  });

  it('needs a motif and rejects invalid codes', () => {
    expect(() => run('find-motif', 'ACGT')).toThrow(/Enter a motif/);
    expect(() => run('find-motif', 'ACGT', { pattern: 'AXG' })).toThrow(/"X" is not a nucleotide/);
  });

  it('searches the reverse strand on request', () => {
    expect(run('find-motif', 'AAAGGGTTT', { pattern: 'CCC', bothStrands: true })).toContain('4\t6\t-\tCCC\t0');
  });
});

describe('reverse-palindromes', () => {
  it('lists palindromes', () => {
    expect(run('reverse-palindromes', 'TTGAATTCAA')).toContain('3\t6\tGAATTC');
  });

  it('rejects min greater than max', () => {
    expect(() => run('reverse-palindromes', 'GAATTC', { minLength: 10, maxLength: 5 })).toThrow(/cannot be larger/);
  });
});

describe('restriction-sites', () => {
  const seq = 'AAGAATTCAAGGATCCAA';

  it('reports cuts for all enzymes with the cut mark in the site', () => {
    const report = run('restriction-sites', seq);
    expect(report).toContain('EcoRI (G^AATTC)\tcuts after 3');
    expect(report).toContain('BamHI (G^GATCC)\tcuts after 11');
  });

  it('can be limited to one enzyme', () => {
    expect(run('restriction-sites', seq, { enzyme: 'BamHI' })).toBe('BamHI (G^GATCC)\tcuts after 11');
  });

  it('says so when nothing cuts', () => {
    expect(run('restriction-sites', 'AAAAAAAA')).toBe('No cut sites found.');
  });
});

describe('virtual-digest', () => {
  const seq = `AAGAATTC${'A'.repeat(30)}GGTCTC${'T'.repeat(30)}AAGCTTAA`;

  it('lists cuts, fragments in order and sizes largest first', () => {
    expect(run('virtual-digest', seq, { enzymes: 'EcoRI, BsaI, HindIII' })).toBe(
      [
        'Linear, 82 bp. 3 cuts, giving 4 fragments.',
        '',
        'Enzyme\tSite\tEnds\tCuts after base',
        "EcoRI\tG^AATT_C\t5' overhang, 4 nt\t3",
        "BsaI\tGGTCTCN^NNNN_N\t5' overhang, 4 nt\t45",
        "HindIII\tA^AGCT_T\t5' overhang, 4 nt\t75",
        '',
        'Fragment\tStart\tEnd\tLength (bp)',
        '1\t1\t3\t3',
        '2\t4\t45\t42',
        '3\t46\t75\t30',
        '4\t76\t82\t7',
        '',
        'Sizes, largest first: 42 bp, 30 bp, 7 bp, 3 bp',
      ].join('\n'),
    );
  });

  it('wraps fragments around the origin of a circular sequence', () => {
    const report = run('virtual-digest', seq, { enzymes: 'ecori hindiii', topology: 'circular' });
    expect(report).toContain('Circular, 82 bp. 2 cuts, giving 2 fragments.');
    expect(report).toContain('2\t76\t3\t10\nFragment 2 runs across the origin.');
  });

  it('says so when nothing cuts', () => {
    expect(run('virtual-digest', 'AAAAAAAAAA', { enzymes: 'NotI' })).toBe(
      "Linear, 10 bp. None of these enzymes cut it.\n\nEnzyme\tSite\tEnds\tCuts after base\nNotI\tGC^GGCC_GC\t5' overhang, 4 nt\tnone",
    );
  });

  it('suggests a name for a typo', () => {
    expect(() => run('virtual-digest', seq, { enzymes: 'EcoRI, BsmB1' })).toThrow('Unknown enzyme "BsmB1". Did you mean BsmBI?');
  });
});

describe('kmer-counts', () => {
  it('lists the most frequent k-mers with their share', () => {
    expect(run('kmer-counts', 'AAAAT', { k: 2, top: 2 })).toBe('2 distinct, 4 total\nK-mer\tCount\tShare\nAA\t3\t75.00%\nAT\t1\t25.00%');
  });

  it('handles a sequence shorter than k', () => {
    expect(run('kmer-counts', 'AC', { k: 5 })).toBe('The sequence is shorter than 5 bases.');
  });
});

describe('pairwise-alignment', () => {
  const fasta = '>one\nACGT\n>two\nAGT';

  it('reports score, identity and the aligned rows', () => {
    const report = run('pairwise-alignment', fasta);
    expect(report).toContain('Global alignment, score 4');
    expect(report).toContain('Identity: 3/4 (75.00%)');
    expect(report).toMatch(/one +1 ACGT 4\n +\| \|\|\ntwo +1 A-GT 3/);
  });

  it('supports local mode', () => {
    expect(run('pairwise-alignment', '>a\nCCCGTTTCCC\n>b\nAAAGTTTAAA', { mode: 'local' })).toContain('Local alignment, score 8');
  });

  it('numbers aligned rows continuing across blocks', () => {
    const long = 'ACGT'.repeat(25);
    const report = run('pairwise-alignment', `>a\n${long}\n>b\n${long}`);
    expect(report).toContain(`a     1 ${long.slice(0, 60)} 60`);
    expect(report).toContain(`a    61 ${long.slice(60)} 100`);
  });

  it('needs two FASTA records', () => {
    expect(() => run('pairwise-alignment', 'ACGT')).toThrow(/two sequences as FASTA/);
    expect(() => run('pairwise-alignment', '>only\nACGT')).toThrow(/two sequences as FASTA/);
  });

  it('notes when extra records are ignored', () => {
    expect(run('pairwise-alignment', '>a\nAC\n>b\nAC\n>c\nAC')).toContain('Aligned the first two of 3 records.');
  });
});

describe('protein-mass', () => {
  it('reports length and average mass', () => {
    expect(run('protein-mass', 'MKTAYIAK')).toBe('Length: 8 aa\nAverage mass: 925.15 Da');
  });

  it('ignores a trailing stop and labels FASTA records', () => {
    expect(run('protein-mass', '>p\nMA*')).toBe('# p\nLength: 2 aa\nAverage mass: 220.29 Da');
  });

  it('explains unsupported residues', () => {
    expect(() => run('protein-mass', 'MAXK')).toThrow(/"X" is not a standard amino acid/);
  });
});

describe('protein-params', () => {
  // Biopython's ProtParam docstring example; its doctest gives 17103.16, 7.72, 17420/17545, 41.98, 0.10 and 0.33/0.29/0.37.
  const example = 'MAEGEITTFTALTEKFNLPPGNYKKPKLLYCSNGGHFLRILPDGTVDGTRDRSDQHIQLQLSAESVGEVYIKSTETGQYLAMDTSGLLYGSQTPSEECLFLERLEENHYNTYTSKKHAEKNWFVGLKKNGSCKRGPRTHYGQKAILFLPLPV';

  it('reports the ProtParam values', () => {
    const report = run('protein-params', `>p\n${example}*`);
    expect(report).toContain('# p\nLength: 152 aa\nAverage mass: 17,103.16 Da\n');
    expect(report).toContain('Theoretical pI: 7.72\n');
    expect(report).toContain('All Cys reduced: 17,420 M⁻¹ cm⁻¹');
    expect(report).toContain('All Cys pairs form cystines: 17,545 M⁻¹ cm⁻¹');
    expect(report).toContain('Instability index: 41.98 (unstable;');
    expect(report).toContain('Secondary structure fraction: helix 0.329, turn 0.289, sheet 0.368');
    expect(report).toContain('  Ala (A)       6    3.9%');
    expect(report).not.toContain('Note:');
  });

  it('explains values that ambiguous letters leave undefined, and still gives the rest', () => {
    const report = run('protein-params', 'MKXAU');
    expect(report).toContain('Average mass: not calculated (no defined mass for X = any amino acid)');
    expect(report).toContain('GRAVY (Kyte-Doolittle): not calculated (the scale has values only for the 20 standard amino acids, not U = selenocysteine, X = any amino acid)');
    expect(report).toContain('Abs 0.1% = not calculated without a mass');
    expect(report).toMatch(/Theoretical pI: \d+\.\d\d\n/);
    expect(report).toContain('  Xaa (X)       1   20.0%');
    expect(report).toContain('Note: letters other than the 20 standard amino acids');
    expect(run('protein-params', 'MKU')).toMatch(/Average mass: [\d,.]+ Da/);
  });

  it('reports an empty record without failing the others, and refuses a stop inside a protein', () => {
    expect(run('protein-params', '>a\n*\n>b\nMK')).toMatch(/^# a\nEmpty sequence: nothing to calculate\.\n\n# b\nLength: 2 aa/);
    expect(() => run('protein-params', 'MK*AL')).toThrow(/a stop inside the protein/);
  });
});

describe('hamming-distance', () => {
  it('reports the distance, share and positions', () => {
    expect(run('hamming-distance', '>a\nACGTACGT\n>b\nACCTACGA')).toBe(
      'a and b\nHamming distance: 2 of 8 positions (25.00%)\nDiffering positions: 3, 8',
    );
  });

  it('says nothing about positions when the sequences are identical', () => {
    expect(run('hamming-distance', '>a\nACGT\n>b\nACGT')).toBe('a and b\nHamming distance: 0 of 4 positions (0.00%)');
  });

  it('abbreviates a long position list', () => {
    const report = run('hamming-distance', `>a\n${'A'.repeat(80)}\n>b\n${'C'.repeat(80)}`);
    expect(report).toContain('and 30 more');
  });

  it('asks for two FASTA records and equal lengths', () => {
    expect(() => run('hamming-distance', 'ACGT')).toThrow(/two sequences as FASTA/);
    expect(() => run('hamming-distance', '>a\nACGT\n>b\nACG')).toThrow(/equal length/);
  });
});

describe('ts-tv', () => {
  it('reports counts and ratio', () => {
    expect(run('ts-tv', '>a\nAGCT\n>b\nGACA')).toBe('a and b\nTransitions: 2\nTransversions: 1\nTs/Tv ratio: 2.00');
  });

  it('explains when there are no transversions', () => {
    expect(run('ts-tv', '>a\nAG\n>b\nGA')).toContain('not defined (no transversions)');
  });
});

describe('consensus-profile', () => {
  it('lists the consensus and one count row per base', () => {
    expect(run('consensus-profile', '>a\nATCC\n>b\nAGCC\n>c\nATCA')).toBe(
      'Consensus: ATCC\nA: 3 0 0 1\nC: 0 0 3 2\nG: 0 1 0 0\nT: 0 2 0 0',
    );
  });
});

describe('melting-temp', () => {
  it('reports Tm, length and GC for nearest-neighbour by default', () => {
    // Biopython: Tm_NN(seq, Na=50, Mg=1.5, dNTPs=0.6, dnac1=250, dnac2=0, saltcorr=7) = 61.504 (a PCR buffer).
    expect(run('melting-temp', 'GCTAGATCGCTAGGATCCTAGA')).toBe('Tm: 61.5 °C\nLength: 22 bases\nGC content: 50.00%');
  });

  it('supports the Wallace rule', () => {
    expect(run('melting-temp', 'ATGCATGC', { method: 'wallace' })).toContain('Tm: 24.0 °C');
  });

  it('responds to the salt and oligo concentrations', () => {
    const base = run('melting-temp', 'GCTAGATCGCTAGGATCCTAGA');
    expect(run('melting-temp', 'GCTAGATCGCTAGGATCCTAGA', { sodiumMm: 150 })).not.toBe(base);
  });

  it('labels each FASTA record', () => {
    expect(run('melting-temp', '>fwd\nGCTAGATCGCTAGGATCCTAGA\n>rev\nGATCGCTAGCTAGGCTAGCTAC')).toMatch(/^# fwd\nTm: 61\.5 °C[\s\S]*# rev\nTm: 63\.2 °C/);
  });

  it('explains unsupported input and bad numbers', () => {
    expect(() => run('melting-temp', 'ACGN')).toThrow(/Only A, C, G and T/);
    expect(() => run('melting-temp', 'ACGTACGT', { primerNm: 0 })).toThrow(/Primer \(nM\) must be a number between/);
  });
});

describe('primer-check', () => {
  it('summarises a primer that passes everything', () => {
    const report = run('primer-check', 'GCTAGATCGCTAGGATCCTAGA');
    expect(report).toMatch(/^All checks passed\./);
    expect(report.match(/^OK/gm)).toHaveLength(5);
  });

  it('counts the checks that need attention', () => {
    const report = run('primer-check', 'GGGGCCCCGG');
    // Tm is 55.3 °C in the PCR buffer (Biopython), inside the 50–65 °C rule; the other four fail.
    expect(report).toMatch(/^4 of 5 checks need attention\./);
    expect(report).toContain('Check  Length 18 to 30: 10 bases');
  });
});

describe('splice-introns', () => {
  const sample = '>gene\nATGGTCTACATAGCTGACAAACAGCACGTAGCAATCGGTCGAATCTCGAGAGGCATATGGTCACATGATCGGTCGAGCGTGTTTCAAAGTTTGCGCCTAG\n>intron1\nATCGGTCGAA\n>intron2\nATCGGTCGAGCGTGT';

  it('removes introns given as extra FASTA records and keeps the gene name', () => {
    const [header, ...rows] = run('splice-introns', sample).split('\n');
    expect(header).toBe('>gene spliced');
    expect(rows.join('')).toHaveLength(75);
  });

  it('removes ranges from a plain sequence', () => {
    expect(run('splice-introns', 'AAACCCGGGTTT', { ranges: '4-6, 10-12' })).toBe('>sequence spliced\nAAAGGG');
  });

  it('uses the ranges and ignores extra records when ranges are given', () => {
    expect(run('splice-introns', '>g\nAAACCCGGG\n>x\nCCC', { ranges: '4-6' })).toBe('>g spliced\nAAAGGG');
  });

  it('asks for introns or ranges', () => {
    expect(() => run('splice-introns', 'ACGTACGT')).toThrow(/introns as FASTA records.*or enter the ranges/);
    expect(() => run('splice-introns', '')).toThrow(/Paste a sequence/);
  });

  it('reports ranges that do not fit', () => {
    expect(() => run('splice-introns', 'ACGT', { ranges: '1-40' })).toThrow(/runs past the end/);
  });
});

describe('vcf-viewer', () => {
  const vcf = [
    '##fileformat=VCFv4.2',
    '##INFO=<ID=DP,Number=1,Type=Integer,Description="Depth">',
    '##INFO=<ID=AF,Number=A,Type=Float,Description="Allele fraction">',
    '#CHROM\tPOS\tID\tREF\tALT\tQUAL\tFILTER\tINFO',
    'chrM\t100\t.\tA\tG\t50\tPASS\tDP=200;AF=0.9',
    'chrM\t200\t.\tC\tT\t10\tq10\tDP=20;AF=0.02',
    'chrM\t300\t.\tAT\tA\t60\tPASS\tDP=150;AF=0.4',
    'chr1\t400\t.\tA\tC\t70\tPASS\tDP=90',
  ].join('\n');

  it('shows a summary and a table', () => {
    const report = run('vcf-viewer', vcf);
    expect(report).toContain('4 variants in the file, 4 match the filters.');
    expect(report).toContain('Ts/Tv of the matching SNVs: 2.00 (2 transitions, 1 transversions)');
    expect(report).toContain('CHROM\tPOS\tREF\tALT\tQUAL\tFILTER\tDEPTH\tAF\tTYPE');
    expect(report).toContain('chrM\t100\tA\tG\t50\tPASS\t200\t0.900\tSNV');
    expect(report).toContain('chrM\t300\tAT\tA\t60\tPASS\t150\t0.400\tdeletion');
  });

  it('applies the filters', () => {
    expect(run('vcf-viewer', vcf, { passOnly: true, minAf: 0.1 })).toContain('2 match the filters');
    expect(run('vcf-viewer', vcf, { chrom: 'chr1' })).toContain('1 match the filters');
    expect(run('vcf-viewer', vcf, { type: 'indel' })).toContain('1 match the filters');
    expect(run('vcf-viewer', vcf, { minDepth: 100 })).toContain('2 match the filters');
    expect(run('vcf-viewer', vcf, { minQual: 55 })).toContain('2 match the filters');
  });

  it('limits the rows shown and says so', () => {
    const report = run('vcf-viewer', vcf, { maxRows: 2 });
    expect(report).toContain('4 match the filters, showing the first 2.');
    expect(report.split('\n').filter((line) => line.startsWith('chr'))).toHaveLength(2);
  });

  it('says when nothing matches', () => {
    expect(run('vcf-viewer', vcf, { minDepth: 100000 })).toBe('4 variants in the file, none match the filters.');
  });

  it('explains empty or non-VCF input and impossible ranges', () => {
    expect(() => run('vcf-viewer', 'hello')).toThrow(/^Line 1: a VCF record needs at least 8 tab-separated columns/);
    expect(() => run('vcf-viewer', '##fileformat=VCFv4.2\n#CHROM\tPOS\tID\tREF\tALT\tQUAL\tFILTER\tINFO\n')).toThrow(/No variants found/);
    expect(() => run('vcf-viewer', vcf, { minAf: 0.8, maxAf: 0.2 })).toThrow(/Minimum allele fraction cannot be larger/);
  });

  it('reports the line of a damaged record', () => {
    expect(() => run('vcf-viewer', '#CHROM\tPOS\nchr1\t5\t.')).toThrow(/^Line 2:/);
  });
});

describe('genbank-convert', () => {
  const genbank = [
    'LOCUS       X                 24 bp    DNA     linear   UNK 01-JAN-2024',
    'DEFINITION  Test sequence.',
    'ACCESSION   X1',
    'VERSION     X1.1',
    'FEATURES             Location/Qualifiers',
    '     source          1..24',
    '     CDS             1..12',
    '                     /gene="abc"',
    '                     /product="test protein"',
    '                     /transl_table=1',
    '                     /codon_start=1',
    '     CDS             complement(13..24)',
    '                     /locus_tag="T_2"',
    '                     /translation="MK"',
    'ORIGIN',
    '        1 atggcctaag aaaaaattta aaat',
    '//',
  ].join('\n');

  it('converts to FASTA with the version and description in the header', () => {
    expect(run('genbank-convert', genbank)).toBe('>X1.1 Test sequence\nATGGCCTAAGAAAAAATTTAAAAT');
  });

  it('lists features as a table, optionally filtered by type', () => {
    const table = run('genbank-convert', genbank, { output: 'features' });
    expect(table).toContain('# X1.1: 3 features, 24 bases');
    expect(table).toContain('CDS\t1..12\t+\tabc\ttest protein');
    expect(table).toContain('CDS\tcomplement(13..24)\t-\tT_2\t');
    expect(run('genbank-convert', genbank, { output: 'features', featureType: 'cds' })).toContain('2 features');
  });

  it('gives CDS proteins from the translation qualifier or by translating', () => {
    const proteins = run('genbank-convert', genbank, { output: 'proteins' }).split('\n');
    expect(proteins).toEqual(['>abc test protein [X1.1 1..12]', 'MA', '>T_2 [X1.1 complement(13..24)]', 'MK']);
  });

  it('explains a file that is not GenBank, or has no CDS', () => {
    expect(() => run('genbank-convert', '>not genbank\nACGT')).toThrow(/No GenBank records found.*LOCUS/);
    expect(() => run('genbank-convert', genbank.replaceAll('CDS', 'gene'), { output: 'proteins' })).toThrow(/No CDS features/);
  });

  it('translates with the transl_table genetic code', () => {
    const ciliate = genbank.replace('/transl_table=1', '/transl_table=6');
    expect(run('genbank-convert', ciliate, { output: 'proteins' }).split('\n')[1]).toBe('MAQE');
  });

  it('refuses to guess a genetic code it does not know', () => {
    const odd = genbank.replace('/transl_table=1', '/transl_table=27');
    expect(() => run('genbank-convert', odd, { output: 'proteins' })).toThrow(/genetic code table 27 is not supported/);
  });
});

describe('vcf-viewer without transversions', () => {
  it('says the ratio is not defined and still gives the counts', () => {
    const report = run('vcf-viewer', '#CHROM\tPOS\tID\tREF\tALT\tQUAL\tFILTER\tINFO\nchr1\t1\t.\tA\tG\t.\t.\t.\nchr1\t2\t.\tC\tT\t.\t.\t.');
    expect(report).toContain('Ts/Tv of the matching SNVs: not defined (2 transitions, 0 transversions)');
  });
});

describe('pairwise-alignment semiglobal modes', () => {
  const fasta = '>text\nTTTACGTTT\n>motif\nACG';

  it('fits the second sequence inside the first and says where', () => {
    const report = run('pairwise-alignment', fasta, { mode: 'fit' });
    expect(report).toContain('Fitting alignment, score 6');
    expect(report).toContain('Aligned part: positions 4-6 of the first sequence, 1-3 of the second');
    expect(report).toContain('text      1 TTTACGTTT 9\n               |||   \nmotif     1 ---ACG--- 3');
  });

  it('charges for the overhang in global mode, which fitting does not', () => {
    expect(run('pairwise-alignment', fasta)).toContain('Global alignment, score -6');
  });

  it('overlaps two reads end to end', () => {
    const report = run('pairwise-alignment', '>r1\nAAAACGTACGT\n>r2\nACGTACGTTTT', { mode: 'overlap' });
    expect(report).toContain('Overlap alignment, score 16');
    expect(report).toContain('Aligned part: positions 4-11 of the first sequence, 1-8 of the second');
  });

  it('still labels local mode', () => {
    expect(run('pairwise-alignment', fasta, { mode: 'local' })).toContain('Local alignment, score 6');
  });
});

describe('find-motif with mismatches', () => {
  it('finds near matches and reports how many bases differ', () => {
    const report = run('find-motif', 'AAGAGTTCAA', { pattern: 'GAATTC', mismatches: 1 });
    expect(report).toBe('1 match\nStart\tEnd\tStrand\tMatch\tMismatches\n3\t8\t+\tGAGTTC\t1');
  });

  it('finds nothing when the allowance is too small', () => {
    expect(run('find-motif', 'AAGAGTTCAA', { pattern: 'GAATTC', mismatches: 0 })).toBe('No matches.');
  });

  it('searches the other strand with mismatches too', () => {
    const report = run('find-motif', 'AAAGGGTTT', { pattern: 'CCC', mismatches: 1, bothStrands: true });
    expect(report).toBe('3 matches\nStart\tEnd\tStrand\tMatch\tMismatches\n3\t5\t-\tCCT\t1\n4\t6\t-\tCCC\t0\n5\t7\t-\tACC\t1');
  });

  it('rejects an allowance outside 0 to 10', () => {
    expect(() => run('find-motif', 'ACGT', { pattern: 'AC', mismatches: 11 })).toThrow(/Allowed mismatches must be a number between 0 and 10/);
  });
});

describe('distance-matrix', () => {
  const fasta = '>a\nAAAAAAAAAA\n>b\nAAAAAAAAAT\n>c\nAAAAAATTTT';

  it('gives a tab-separated p-distance matrix', () => {
    expect(run('distance-matrix', fasta)).toBe(
      ['p-distance, 3 sequences, 10 sites', '', '\ta\tb\tc', 'a\t0.0000\t0.1000\t0.4000', 'b\t0.1000\t0.0000\t0.3000', 'c\t0.4000\t0.3000\t0.0000'].join('\n'),
    );
  });

  it('applies the Jukes-Cantor correction and writes NA when it is undefined', () => {
    expect(run('distance-matrix', fasta, { model: 'jc' })).toContain('a\t0.0000\t0.1073\t');
    expect(run('distance-matrix', '>a\nAAAA\n>b\nCCCC', { model: 'jc' })).toContain('a\t0.0000\tNA');
  });

  it('asks for aligned FASTA records', () => {
    expect(() => run('distance-matrix', 'ACGT')).toThrow(/two sequences as FASTA/);
    expect(() => run('distance-matrix', '>a\nACGT\n>b\nACG')).toThrow(/aligned to the same length/);
  });
});

describe('build-tree', () => {
  const fasta = '>a\nAAAAAAAAAA\n>b\nAAAAAAAAAT\n>c\nAAAAAATTTT\n>d\nAAAAAAATTT';

  it('gives a Newick tree with every sequence as a leaf', () => {
    const tree = run('build-tree', fasta, { model: 'p' });
    expect(tree).toMatch(/^\(.*\);$/);
    for (const name of ['a', 'b', 'c', 'd']) expect(tree).toMatch(new RegExp(`[(,]${name}:`));
  });

  it('reproduces the distances exactly for three sequences with neighbour-joining', () => {
    const tree = run('build-tree', '>a\nAAAAAAAAAA\n>b\nAAAAAAAAAT\n>c\nAAAAAATTTT', { method: 'nj', model: 'p' });
    const { names, values } = leafDistances(parseNewick(tree));
    const at = (x: string, y: string) => values[names.indexOf(x)][names.indexOf(y)];
    expect(at('a', 'b')).toBeCloseTo(0.1, 5);
    expect(at('a', 'c')).toBeCloseTo(0.4, 5);
    expect(at('b', 'c')).toBeCloseTo(0.3, 5);
  });

  it('gives a rooted tree with UPGMA', () => {
    expect(run('build-tree', '>a\nAAAA\n>b\nAAAT', { method: 'upgma', model: 'p' })).toBe('(a:0.125,b:0.125);');
  });

  it('explains when Jukes-Cantor cannot be used', () => {
    expect(() => run('build-tree', '>a\nAAAA\n>b\nCCCC', { model: 'jc' })).toThrow(/too different for the Jukes-Cantor correction.*Try p-distance/);
  });

  it('feeds the Newick Info tool in a workflow', () => {
    const results = runRecipe(PRESETS.find((p) => p.id === 'build-tree-describe')!.steps, fasta, getTool);
    expect(results[0].output).toMatch(/;$/);
    expect(results[1].output).toContain('Leaves: 4');
  });
});

describe('newick-info', () => {
  const tree = '((A:1,B:2)X:3,(C,D:4):5,E:6);';

  it('summarises the tree and lists the leaf distances', () => {
    const report = run('newick-info', tree);
    expect(report).toContain('Leaves: 5');
    expect(report).toContain('Internal nodes: 3');
    expect(report).toContain('Total branch length: 21');
    expect(report).toContain('Branches without a length: 1 (counted as 0)');
    expect(report).toContain('Leaf names: A, B, C, D, E');
    expect(report).toContain('A\t0\t3\t9\t13\t10');
  });

  it('skips the distance table for large trees', () => {
    const big = `(${Array.from({ length: 31 }, (_, i) => `L${i}:1`).join(',')});`;
    const report = run('newick-info', big);
    expect(report).toContain('Leaves: 31');
    expect(report).toContain('distance table is shown for trees with up to 30 leaves');
    expect(report).not.toContain('Distance between leaves');
  });

  it('explains a malformed tree', () => {
    expect(() => run('newick-info', '(A,B')).toThrow(/Newick error at character .*parentheses are closed/);
    expect(() => run('newick-info', '')).toThrow(/Enter a tree/);
  });
});

describe('hardy-weinberg', () => {
  it('works out the cystic fibrosis example from 1 in 2,500 affected', () => {
    expect(run('hardy-weinberg', '1/2500')).toBe(
      [
        'Disease allele frequency (q): 0.02 (1 in 50)',
        'Affected (q²): 0.0004 (1 in 2,500)',
        'Carriers (2pq): 0.0392 (1 in 25.5)',
        'Unaffected non-carriers (p²): 0.96',
        '',
        'Two carriers: each child has a 25% chance of being affected and a 50% chance of being a carrier.',
        'One affected parent and a partner chosen at random: about a 2% chance that a child is affected.',
      ].join('\n'),
    );
  });

  it('starts from a carrier frequency or an allele frequency', () => {
    expect(run('hardy-weinberg', '1 in 25', { known: 'carrier' })).toContain('Affected (q²): 0.000417 (1 in 2,400)');
    expect(run('hardy-weinberg', '2%', { known: 'allele' })).toContain('Carriers (2pq): 0.0392 (1 in 25.5)');
  });

  it('explains values it cannot use', () => {
    expect(() => run('hardy-weinberg', '')).toThrow(/Enter a frequency/);
    expect(() => run('hardy-weinberg', 'common')).toThrow(/is not a frequency/);
    expect(() => run('hardy-weinberg', '3/4', { known: 'carrier' })).toThrow(/at most 0.5/);
  });
});

describe('Reverse Translate tool', () => {
  it('writes FASTA with the inexact positions in the header', () => {
    expect(run('reverse-translate', '>p1 my protein\nMLW*\n>p2\nMK')).toBe('>p1 back-translated; inexact at L2, *4\nATGYTNTGGTRR\n>p2 back-translated\nATGAAR');
  });

  it('back-translates plain text and follows the genetic code', () => {
    expect(run('reverse-translate', 'mw', { code: 'vertebrateMito' })).toBe('>sequence back-translated\nATRTGR');
  });
});

describe('codon-usage', () => {
  it('reports counts, GC by codon position, CAI and the 64-codon table for each record', () => {
    const report = run('codon-usage', '>a\nATGCTGAAATAAGC\n>b\nATGNNNTAAGGG');
    const [first, second] = report.split('\n\n');
    expect(first.split('\n').slice(0, 5)).toEqual([
      '# a',
      'Codons: 4',
      'GC: 25.00% (GC1 25.00%, GC2 0.00%, GC3 50.00%)',
      'CAI (E. coli, Sharp & Li 1987): 1.000',
      'Note: 2 bases after the last full codon ignored.',
    ]);
    expect(first).toContain('Codon\tAmino acid\tCount\tPer thousand\tRSCU');
    expect(first).toContain('CTG\tLeu\t1\t250.0\t6.00');
    expect(first).toContain('TTA\tLeu\t0\t0.0\t0.00');
    expect(first).toContain('TGT\tCys\t0\t0.0\t-');
    expect(first.split('\n').filter((line) => /^[ACGT]{3}\t/.test(line))).toHaveLength(64);
    expect(second).toContain('Note: 1 codon with letters other than A, C, G and T left out.');
    expect(second).toContain('Note: 1 internal stop codon (codon 3).');
  });

  it('skips CAI for a code with different codons, and says when there is no codon to count', () => {
    expect(run('codon-usage', 'AC')).toBe('No complete codon of A, C, G and T to count.');
    expect(run('codon-usage', 'ATGAAATAA', { code: 'vertebrateMito' })).toContain('CAI (E. coli, Sharp & Li 1987): not calculated');
  });
});

describe('gc-window', () => {
  const island = 'CG'.repeat(150);
  const sequence = 'AT'.repeat(150) + island + 'AT'.repeat(150);

  it('lists merged CpG-island-like regions, then one row per window', () => {
    const lines = run('gc-window', sequence, { window: 200, step: 100 }).split('\n');
    expect(lines.slice(0, 4)).toEqual([
      'CpG-island-like regions (GC above 50%, CpG o/e above 0.6): 1',
      'Start\tEnd\tLength',
      '301\t600\t300',
      'Windows: 8 of 200 bases, every 100 bases',
    ]);
    expect(lines[4]).toBe('Start\tEnd\tGC %\tGC skew\tCpG o/e\tIsland-like');
    expect(lines[5]).toBe('1\t200\t0.00\t-\t-\tno');
    expect(lines).toContain('301\t500\t100.00\t0.0000\t2.000\tyes');
    expect(lines).toHaveLength(13);
  });

  it('says which bases no full window reaches, and skips islands for short windows', () => {
    const report = run('gc-window', 'ACGTACGTAC', { window: 4, step: 4 });
    expect(report).toContain('CpG islands not checked: they need windows of at least 200 bases.');
    expect(report).toContain('Windows: 2 of 4 bases, every 4 bases; the last 2 bases are in no full window');
    expect(run('gc-window', 'ACGT')).toBe('The sequence (4 bases) is shorter than the window.');
  });
});
