import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MT_FEATURES, RCRS_LENGTH, RCRS_SEQUENCE, featuresAt, proteinEffects, refBase } from '../../src/core/mtdna/annotate';
import { annotateCall, isMitoContig, readMtCalls } from '../../src/core/mtdna/calls';
import { extractFeature, parseGenBank } from '../../src/core/parse/genbank';
import { translate } from '../../src/core/translate/translate';

// NCBI NC_012920.1, parsed here with GeneKit's own GenBank parser. The shipped table was generated with Biopython,
// so these tests also check the two parsers against each other.
const [record] = parseGenBank(readFileSync(new URL('../fixtures/NC_012920.1.gb', import.meta.url), 'utf8'));
const cds = record.features.filter((feature) => feature.type === 'CDS');

describe('the shipped mtDNA reference matches NCBI NC_012920.1', () => {
  it('has the same sequence and length', () => {
    expect(RCRS_LENGTH).toBe(16569);
    expect(RCRS_SEQUENCE).toBe(record.sequence.toUpperCase());
  });

  it('lists every gene: 13 proteins, 2 rRNAs, 22 tRNAs and the control region', () => {
    const count = (kind: string) => MT_FEATURES.filter((feature) => feature.kind === kind).length;
    expect([count('protein'), count('rRNA'), count('tRNA'), count('control')]).toEqual([13, 2, 22, 1]);
  });

  it('puts each gene at the coordinates in the GenBank record', () => {
    const typeOf = { CDS: 'protein', rRNA: 'rRNA', tRNA: 'tRNA' } as const;
    const expected = record.features
      .filter((feature) => feature.type in typeOf)
      .map((feature) => ({ kind: typeOf[feature.type as keyof typeof typeOf], ranges: feature.parts.map((p) => [p.start, p.end]).sort((a, b) => a[0] - b[0]), strand: feature.strand === -1 ? '-' : '+' }));
    const actual = MT_FEATURES.filter((feature) => feature.kind !== 'control').map((feature) => ({ kind: feature.kind, ranges: feature.ranges, strand: feature.strand }));
    const sort = (items: { ranges: readonly (readonly number[])[] }[]) => [...items].sort((a, b) => a.ranges[0][0] - b.ranges[0][0]);
    expect(sort(actual)).toEqual(sort(expected));
    const control = MT_FEATURES.find((feature) => feature.kind === 'control')!;
    expect(control.ranges).toEqual([[1, 576], [16024, 16569]]);
  });

  it('translates every gene (genetic code 2) to the protein NCBI lists, apart from the start residue', () => {
    expect(cds).toHaveLength(13);
    for (const feature of cds) {
      const published = feature.qualifiers.translation[0];
      const ours = translate(extractFeature(record, feature), { code: 'vertebrateMito' }).replace(/\*$/, '');
      expect(ours.slice(1), feature.qualifiers.gene[0]).toBe(published.slice(1));
    }
  });
});

describe('protein effects of single-base changes', () => {
  it('agrees with mutating the gene and translating it again, for every base of every protein gene', () => {
    let checked = 0;
    for (const feature of cds) {
      const [start, end] = feature.parts[0] ? [feature.parts[0].start, feature.parts[0].end] : [0, 0];
      const reverse = feature.strand === -1;
      const geneName = MT_FEATURES.find((item) => item.kind === 'protein' && item.ranges[0][0] === start)!.name;
      const whole = Math.floor((end - start + 1) / 3);
      const original = translate(extractFeature(record, feature), { code: 'vertebrateMito' });
      for (let position = start; position <= end; position++) {
        for (const alt of 'ACGT') {
          if (alt === RCRS_SEQUENCE[position - 1]) continue;
          const mutated = RCRS_SEQUENCE.slice(0, position - 1) + alt + RCRS_SEQUENCE.slice(position);
          const changed = translate(extractFeature({ sequence: mutated }, feature), { code: 'vertebrateMito' });
          const offset = reverse ? end - position : position - start;
          const index = Math.floor(offset / 3);
          const effects = proteinEffects(position, RCRS_SEQUENCE[position - 1], alt).filter((e) => e.gene === geneName);
          expect(effects).toHaveLength(1);
          const effect = effects[0];
          if (index >= whole) {
            expect(effect.kind).toBe('stop codon');
          } else {
            const before = original[index];
            const after = changed[index];
            expect(effect.change).toBe(`${before === '*' ? 'Stop' : before} → ${after === '*' ? 'Stop' : after}`);
            expect(effect.kind).toBe(before === after ? 'synonymous' : after === '*' ? 'nonsense' : before === '*' ? 'stop lost' : 'missense');
          }
          checked++;
        }
      }
    }
    expect(checked).toBeGreaterThan(11000);
  });

  it('reports both genes where genes overlap', () => {
    // MT-ATP8 (8366-8572) and MT-ATP6 (8527-9207) overlap by 46 bases.
    expect(featuresAt(8550).map((f) => f.name)).toEqual(['MT-ATP8', 'MT-ATP6']);
    expect(proteinEffects(8550, RCRS_SEQUENCE[8549], RCRS_SEQUENCE[8549] === 'A' ? 'G' : 'A')).toHaveLength(2);
  });

  it('flags insertions and deletions in a gene as frameshifts unless they are a multiple of three', () => {
    expect(proteinEffects(4600, 'A', 'AC')).toEqual([{ gene: 'MT-ND2', kind: 'frameshift' }]);
    expect(proteinEffects(4600, 'A', 'ACCC')).toEqual([{ gene: 'MT-ND2', kind: 'in-frame indel' }]);
    expect(proteinEffects(100, 'A', 'AC')).toEqual([]);
  });
});

describe('annotating a call', () => {
  const call = (position: number, ref: string, alt: string) => ({ sample: 's', position, ref, alt, alleleFraction: 0.5, depth: 100, filter: 'PASS' });

  it('names the variant, its gene and its protein effect', () => {
    // m.3243A>G, the MELAS variant, sits in MT-TL1.
    const variant = annotateCall(call(3243, 'A', 'G'));
    expect(variant).toMatchObject({ label: 'A3243G', loci: ['MT-TL1'], effects: [], refMatchesRcrs: true, notes: [] });
    // m.11778G>A (LHON) is in MT-ND4 and changes arginine to histidine.
    expect(annotateCall(call(11778, 'G', 'A'))).toMatchObject({ loci: ['MT-ND4'], effects: ['MT-ND4: missense, R → H (codon 340)'] });
  });

  it('flags a REF base that is not the rCRS base', () => {
    const variant = annotateCall(call(263, RCRS_SEQUENCE[262] === 'A' ? 'C' : 'A', 'G'));
    expect(variant.refMatchesRcrs).toBe(false);
    expect(variant.notes[0]).toMatch(/not the rCRS base/);
  });

  it('notes the placeholder at 3107 and treats any REF there as a match', () => {
    expect(refBase(3107)).toBe('N');
    const variant = annotateCall(call(3107, 'C', 'T'));
    expect(variant.refMatchesRcrs).toBe(true);
    expect(variant.notes).toEqual(['Position 3107 is a placeholder N in the rCRS']);
  });

  it('reports a position outside the genome', () => {
    expect(annotateCall(call(20000, 'A', 'G')).notes[0]).toMatch(/outside the 16569 bp reference/);
  });
});

describe('reading calls', () => {
  const vcf = (rows: string[], samples = 'S1\tS2') =>
    [
      '##fileformat=VCFv4.2',
      '##FORMAT=<ID=GT,Number=1,Type=String,Description="Genotype">',
      '##FORMAT=<ID=AF,Number=1,Type=String,Description="Allele fraction">',
      '##FORMAT=<ID=DP,Number=1,Type=Integer,Description="Depth">',
      '##FORMAT=<ID=AD,Number=R,Type=Integer,Description="Allele depths">',
      `#CHROM\tPOS\tID\tREF\tALT\tQUAL\tFILTER\tINFO\tFORMAT\t${samples}`,
      ...rows,
    ];

  it('reads a multi-sample VCF in the mutserve style, where reference samples are a lone 0', async () => {
    const set = await readMtCalls(vcf(['chrM\t263\t.\tA\tG\t.\tPASS\t.\tGT:AF:DP\t1:0.998:900\t0'], 'S1\tS2'));
    expect(set.format).toBe('vcf');
    expect(set.samples).toEqual(['S1', 'S2']);
    expect(set.calls).toEqual([{ sample: 'S1', position: 263, ref: 'A', alt: 'G', alleleFraction: 0.998, depth: 900, filter: 'PASS', heteroplasmic: false }]);
  });

  it('takes the fraction from AD when there is no AF, and reads each ALT of a multi-allelic site', async () => {
    const set = await readMtCalls(vcf(['MT\t100\t.\tG\tA,T\t50\t.\t.\tGT:AD:DP\t0/1:90,10,0:100\t1/2:0,60,40:100'], 'S1\tS2'));
    expect(set.calls.map((c) => [c.sample, c.alt, c.alleleFraction])).toEqual([
      ['S1', 'A', 0.1],
      ['S2', 'A', 0.6],
      ['S2', 'T', 0.4],
    ]);
  });

  it('handles mutserve rows where AF is declared as one value but lists one per allele, or is a lone value for the second alt', async () => {
    const mutserve = [
      '##fileformat=VCFv4.2',
      '##FORMAT=<ID=GT,Number=1,Type=String,Description="Genotype">',
      '##FORMAT=<ID=AF,Number=1,Type=String,Description="Inferred Allele Frequency of top (non-reference) allele">',
      '##FORMAT=<ID=DP,Number=1,Type=Integer,Description="Read Depth">',
      '#CHROM	POS	ID	REF	ALT	QUAL	FILTER	INFO	FORMAT	S1	S2',
      'chrM	3107	.	N	C,T,G	.	PASS	.	GT:AF:DP	2/1:0.632,0.364:250	0',
      'chrM	195	.	T	A,C	.	PASS	.	GT:AF:DP	2:0.999:12288	0',
      'chrM	13789	.	T	C,G	.	PASS	.	GT:AF:DP	0/2:0.01:11778	0',
    ];
    const set = await readMtCalls(mutserve);
    expect(set.calls.map((c) => [c.position, c.alt, c.alleleFraction])).toEqual([
      [3107, 'C', 0.632],
      [3107, 'T', 0.364],
      [195, 'C', 0.999],
      [13789, 'G', 0.01],
    ]);
  });

  it('treats a homozygous alternative genotype without a fraction as 100%', async () => {
    const set = await readMtCalls(vcf(['chrM\t73\t.\tA\tG\t.\t.\t.\tGT\t1/1\t0/0']));
    expect(set.calls).toEqual([{ sample: 'S1', position: 73, ref: 'A', alt: 'G', alleleFraction: 1, depth: null, filter: null, heteroplasmic: false }]);
  });

  it('reads fractions from INFO in a sites-only VCF', async () => {
    const set = await readMtCalls([
      '##fileformat=VCFv4.2',
      '##INFO=<ID=AF,Number=A,Type=Float,Description="Allele fraction">',
      '#CHROM\tPOS\tID\tREF\tALT\tQUAL\tFILTER\tINFO',
      'chrM\t8993\t.\tT\tG\t.\tPASS\tAF=0.35;DP=2000',
    ]);
    expect(set.samples).toEqual(['']);
    expect(set.calls[0]).toMatchObject({ sample: '', position: 8993, alleleFraction: 0.35, depth: 2000 });
  });

  it('skips other contigs and says so when none is mitochondrial', async () => {
    const mixed = await readMtCalls(vcf(['chr1\t10\t.\tA\tC\t.\t.\t.\tGT:AF\t1:1\t0', 'chrM\t16\t.\tA\tC\t.\t.\t.\tGT:AF\t1:0.5\t0']));
    expect(mixed.skippedRecords).toBe(1);
    expect(mixed.calls).toHaveLength(1);
    await expect(readMtCalls(vcf(['chr1\t10\t.\tA\tC\t.\t.\t.\tGT\t1\t0']))).rejects.toThrow(/No mitochondrial records found.*chr1/);
  });

  it('reads a mutserve table', async () => {
    const set = await readMtCalls([
      'ID\tFilter\tPos\tRef\tVariant\tVariantLevel\tMajorBase\tMajorLevel\tMinorBase\tMinorLevel\tCoverage\tCoverageFWD\tCoverageREV\tType\tMeanBaseQuality',
      'HG1.bam\tPASS\t64\tC\tT\t0.998\tT\t\t-\t\t9908\t4486\t5422\t1\t29.9',
      'HG2.bam\tPASS\t152\tT\tC\t0.12\tT\t0.88\tC\t0.12\t5000\t2500\t2500\t2\t30',
    ]);
    expect(set.format).toBe('mutserve');
    expect(set.samples).toEqual(['HG1.bam', 'HG2.bam']);
    expect(set.calls[1]).toEqual({ sample: 'HG2.bam', position: 152, ref: 'T', alt: 'C', alleleFraction: 0.12, depth: 5000, filter: 'PASS' });
  });

  it('rejects other files with a clear message', async () => {
    await expect(readMtCalls(['>seq1', 'ACGT'])).rejects.toThrow(/not a VCF or a mutserve table/);
    await expect(readMtCalls([])).rejects.toThrow(/empty/);
  });

  it('knows the usual names of the mitochondrial contig', () => {
    for (const name of ['chrM', 'MT', 'chrMT', 'NC_012920.1', 'rCRS']) expect(isMitoContig(name)).toBe(true);
    expect(isMitoContig('chr1')).toBe(false);
  });
});

describe('the example file', () => {
  it('is read cleanly and every REF base matches the rCRS', async () => {
    const { EXAMPLE_VCF } = await import('../../src/core/mtdna/example');
    const set = await readMtCalls(EXAMPLE_VCF.split('\n'));
    expect(set.samples).toEqual(['example-mother', 'example-child']);
    expect(set.calls.filter((call) => call.sample === 'example-mother')).toHaveLength(13);
    expect(set.calls.filter((call) => call.sample === 'example-child')).toHaveLength(13);
    for (const call of set.calls) expect(annotateCall(call).refMatchesRcrs, `${call.position}`).toBe(true);
  });
});

describe('summary and geometry', () => {
  it('groups allele fractions into bands', async () => {
    const { fractionBand } = await import('../../src/core/mtdna/summary');
    expect([1, 0.95, 0.949, 0.1, 0.099, 0, null].map(fractionBand)).toEqual([
      'homoplasmic', 'homoplasmic', 'heteroplasmic', 'heteroplasmic', 'low-level', 'low-level', 'unknown',
    ]);
  });

  it('summarises and exports variants', async () => {
    const { summarise, variantsToTsv } = await import('../../src/core/mtdna/summary');
    const { EXAMPLE_VCF } = await import('../../src/core/mtdna/example');
    const variants = (await readMtCalls(EXAMPLE_VCF.split('\n'))).calls.filter((call) => call.sample === 'example-mother').map(annotateCall);
    const summary = summarise(variants);
    expect(summary.total).toBe(13);
    expect(summary.byBand).toEqual({ homoplasmic: 7, heteroplasmic: 4, 'low-level': 2, unknown: 0 });
    const tsv = variantsToTsv(variants).split('\n');
    expect(tsv).toHaveLength(14);
    expect(tsv[0].split('\t')).toHaveLength(11);
    expect(tsv.find((row) => row.includes('A3243G'))).toContain('MT-TL1');
  });

  it('places position 1 at the top and runs clockwise', async () => {
    const { angleOf, polar } = await import('../../src/core/mtdna/geometry');
    const top = polar({ x: 0, y: 0 }, 10, angleOf(1));
    expect(top.x).toBeCloseTo(0);
    expect(top.y).toBeCloseTo(-10);
    const bottom = polar({ x: 0, y: 0 }, 10, angleOf(1 + RCRS_LENGTH / 2));
    expect(bottom.y).toBeCloseTo(10);
    const quarter = polar({ x: 0, y: 0 }, 10, angleOf(1 + RCRS_LENGTH / 4));
    expect(quarter.x).toBeCloseTo(10);
  });
});

describe('comparing two samples', () => {
  const variant = (position: number, alleleFraction: number | null, alt = 'G', sample = 's') =>
    annotateCall({ sample, position, ref: RCRS_SEQUENCE[position - 1], alt, alleleFraction, depth: 100, filter: 'PASS' });

  it('sorts variants into in both, changed level, and only in one sample', async () => {
    const { compareSamples } = await import('../../src/core/mtdna/compare');
    const first = [variant(3243, 0.18), variant(10398, 0.62), variant(11778, 0.08, 'A')];
    const second = [variant(3243, 0.46), variant(10398, 0.6), variant(16519, 0.21, 'C')];
    const rows = compareSamples(first, second);
    expect(rows.map((row) => [row.position, row.status])).toEqual([
      [3243, 'changed'],
      [10398, 'shared'],
      [11778, 'only-first'],
      [16519, 'only-second'],
    ]);
    expect(rows[0].change).toBeCloseTo(0.28);
    expect(rows[2].change).toBeCloseTo(-0.08);
    expect(rows[3].change).toBeCloseTo(0.21);
    expect(rows[0].loci).toEqual(['MT-TL1']);
  });

  it('counts a change of exactly the threshold as changed, and respects a custom threshold', async () => {
    const { compareSamples } = await import('../../src/core/mtdna/compare');
    // Deep coverage, so only the size of the change decides.
    const deep = (position: number, fraction: number) => ({ ...variant(position, fraction), depth: 20_000 });
    expect(compareSamples([deep(3243, 0.2)], [deep(3243, 0.3)])[0].status).toBe('changed');
    expect(compareSamples([deep(3243, 0.2)], [deep(3243, 0.29)])[0].status).toBe('shared');
    expect(compareSamples([deep(3243, 0.2)], [deep(3243, 0.25)], 0.05)[0].status).toBe('changed');
  });

  it('needs a change to be beyond sampling noise when read depths are known', async () => {
    const { compareSamples } = await import('../../src/core/mtdna/compare');
    const at = (fraction: number, depth: number | null) => ({ ...variant(3243, fraction), depth });
    const shallow = compareSamples([at(0.2, 30)], [at(0.4, 30)])[0];
    expect(shallow).toMatchObject({ status: 'shared' });
    expect(shallow.pValue).toBeGreaterThan(0.01);
    const deep = compareSamples([at(0.2, 3000)], [at(0.4, 3000)])[0];
    expect(deep).toMatchObject({ status: 'changed' });
    expect(deep.pValue).toBeLessThan(1e-50);
    // Without depths only the size of the change can be judged.
    expect(compareSamples([at(0.2, null)], [at(0.4, null)])[0]).toMatchObject({ status: 'changed', pValue: null });
  });

  it('pairs an indel written at different places in a repeat', async () => {
    const { compareSamples } = await import('../../src/core/mtdna/compare');
    const insertion = (position: number) => annotateCall({ sample: 's', position, ref: RCRS_SEQUENCE[position - 1], alt: `${RCRS_SEQUENCE[position - 1]}C`, alleleFraction: 0.9, depth: null, filter: 'PASS' });
    const rows = compareSamples([insertion(309)], [insertion(303)]);
    expect(rows).toHaveLength(1);
    expect(rows[0].status).toBe('shared');
  });

  it('keeps different alleles at one position apart and leaves the change unknown without fractions', async () => {
    const { compareSamples } = await import('../../src/core/mtdna/compare');
    const rows = compareSamples([variant(3107, 0.5, 'T'), variant(73, null)], [variant(3107, 0.5, 'C'), variant(73, 0.99)]);
    expect(rows.map((row) => `${row.position}${row.alt}:${row.status}`)).toEqual(['73G:shared', '3107C:only-second', '3107T:only-first']);
    expect(rows[0].change).toBeNull();
  });

  it('compares the example mother and child and exports the comparison', async () => {
    const { compareSamples, countStatuses, comparisonToTsv } = await import('../../src/core/mtdna/compare');
    const { EXAMPLE_VCF } = await import('../../src/core/mtdna/example');
    const { calls } = await readMtCalls(EXAMPLE_VCF.split('\n'));
    const of = (name: string) => calls.filter((call) => call.sample === name).map(annotateCall);
    const rows = compareSamples(of('example-mother'), of('example-child'));
    expect(countStatuses(rows)).toEqual({ shared: 10, changed: 2, 'only-first': 1, 'only-second': 1 });
    const tsv = comparisonToTsv(rows, 'mother', 'child').split('\n');
    expect(tsv).toHaveLength(15);
    expect(tsv[0]).toContain('AlleleFraction_mother\tAlleleFraction_child');
    expect(tsv.find((row) => row.startsWith('3243'))!.split('\t').slice(4, 8)).toEqual(['0.18', '0.46', '0.28', 'Level changed']);
    expect(tsv.find((row) => row.startsWith('11778'))!.split('\t').slice(4, 8)).toEqual(['0.08', '', '-0.08', 'Only in first']);
  });
});

describe('merging files', () => {
  const set = (samples: string[], calls: [string, number][]) =>
    ({ format: 'vcf' as const, samples, skippedRecords: 0, contigsSeen: ['chrM'], calls: calls.map(([sample, position]) => ({ sample, position, ref: 'A', alt: 'G', alleleFraction: 1, depth: 10, filter: null })) });

  it('keeps one file unchanged', async () => {
    const { mergeCallSets } = await import('../../src/core/mtdna/calls');
    const merged = mergeCallSets([{ source: 'a.vcf', set: set([''], [['', 73]]) }]);
    expect(merged.samples).toEqual(['']);
    expect(merged.calls[0].sample).toBe('');
  });

  it('adds the file name only to sample names that clash, and names unnamed samples after their file', async () => {
    const { mergeCallSets } = await import('../../src/core/mtdna/calls');
    const merged = mergeCallSets([
      { source: 'mother.vcf', set: set(['S1', 'M'], [['S1', 73], ['M', 263]]) },
      { source: 'child.vcf', set: set(['S1'], [['S1', 750]]) },
      { source: 'plain.vcf', set: set([''], [['', 1438]]) },
    ]);
    expect(merged.samples).toEqual(['S1 (mother.vcf)', 'M', 'S1 (child.vcf)', 'plain.vcf']);
    expect(merged.calls.map((call) => `${call.sample}@${call.position}`)).toEqual(['S1 (mother.vcf)@73', 'M@263', 'S1 (child.vcf)@750', 'plain.vcf@1438']);
  });

  it('still keeps names apart when the same file is added twice', async () => {
    const { mergeCallSets } = await import('../../src/core/mtdna/calls');
    const merged = mergeCallSets([
      { source: 'a.vcf', set: set(['S1'], [['S1', 73]]) },
      { source: 'a.vcf', set: set(['S1'], [['S1', 73]]) },
    ]);
    expect(merged.samples).toEqual(['S1 (a.vcf)', 'S1 (a.vcf) 2']);
    expect(new Set(merged.calls.map((call) => call.sample)).size).toBe(2);
  });
});

describe('where the allele fraction comes from', () => {
  const header = (samples: string) => [
    '##fileformat=VCFv4.2',
    '##INFO=<ID=AF,Number=A,Type=Float,Description="Allele frequency">',
    '##INFO=<ID=DP,Number=1,Type=Integer,Description="Total depth">',
    '##FORMAT=<ID=GT,Number=1,Type=String,Description="Genotype">',
    '##FORMAT=<ID=AD,Number=R,Type=Integer,Description="Allele depths">',
    `#CHROM\tPOS\tID\tREF\tALT\tQUAL\tFILTER\tINFO\tFORMAT\t${samples}`,
  ];

  it('never reads a multi-sample file’s INFO AF (a cohort frequency) as one sample’s heteroplasmy', async () => {
    // 1000 Genomes style: haploid genotypes, INFO AF = how many people carry it.
    const set = await readMtCalls([...header('A\tB'), 'chrM\t73\t.\tA\tG\t.\tPASS\tAF=0.5;DP=4000\tGT\t1\t0']);
    expect(set.calls).toHaveLength(1);
    expect(set.calls[0]).toMatchObject({ sample: 'A', alleleFraction: 1, depth: null });
  });

  it('prefers the sample’s own allele depths over INFO, and still reads INFO in a single-sample file', async () => {
    const both = await readMtCalls([...header('A\tB'), 'chrM\t3243\t.\tA\tG\t.\tPASS\tAF=0.5\tGT:AD\t0/1:70,30\t0/1:40,60']);
    expect(both.calls.map((call) => call.alleleFraction)).toEqual([0.3, 0.6]);
    const single = await readMtCalls([...header('A'), 'chrM\t3243\t.\tA\tG\t.\tPASS\tAF=0.25;DP=900\tGT\t0/1']);
    expect(single.calls[0]).toMatchObject({ alleleFraction: 0.25, depth: 900 });
  });
});
