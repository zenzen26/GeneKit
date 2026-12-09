import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { annotateCall, readMtCalls } from '../../src/core/mtdna/calls';
import { buildPhylotree, classify, profileFromVariants } from '../../src/core/mtdna/haplogroup';
import { checkContamination } from '../../src/core/mtdna/contamination';
import { PHYLOTREE_NAME, PHYLOTREE_TREE, PHYLOTREE_WEIGHTS } from '../../src/core/mtdna/phylotree.generated';

/**
 * Opt-in check on real data that is not committed: a mutserve VCF and the haplocheck HTML report for the same samples.
 * haplocheck runs Haplogrep on each sample's major profile and records the haplogroup and its quality.
 * haplocheck 1.3.3 uses the original PhyloTree 17, while GeneKit uses the Forensic Update, which adds paragroups
 * (B5a1c1a1*) and some subclades (U2e1b2). So a call agrees when haplocheck's haplogroup is GeneKit's or an ancestor of it.
 *   GENEKIT_MUTSERVE_VCF=path/to/mutserve.vcf.gz GENEKIT_HAPLOCHECK_HTML=path/to/haplocheck.html npx vitest run tests/perf/haplocheck.test.ts
 */
const vcfPath = process.env.GENEKIT_MUTSERVE_VCF;
const htmlPath = process.env.GENEKIT_HAPLOCHECK_HTML;

interface HaplocheckRow {
  id: string;
  hgMajor: string;
  hgMajorQ: string;
  status: string;
  overallLevel: string;
}

function readHaplocheck(path: string): HaplocheckRow[] {
  const html = readFileSync(path, 'utf8');
  for (const match of html.matchAll(/base64,([A-Za-z0-9+/=]+)/g)) {
    const script = Buffer.from(match[1], 'base64').toString('utf8');
    const start = script.indexOf('data: [{"id"');
    if (start >= 0) return JSON.parse(script.slice(start + 6, script.indexOf('\n', start)).trim().replace(/,$/, ''));
  }
  throw new Error('No sample table in the haplocheck report');
}

describe.skipIf(!vcfPath || !htmlPath)('haplogroups agree with haplocheck on real samples (opt-in)', () => {
  it('calls the same major haplogroup for uncontaminated samples', async () => {
    const tree = buildPhylotree(PHYLOTREE_NAME, PHYLOTREE_TREE, PHYLOTREE_WEIGHTS);
    const bytes = readFileSync(vcfPath!);
    const text = new TextDecoder().decode(vcfPath!.endsWith('.gz') ? gunzipSync(bytes) : bytes);
    const set = await readMtCalls(text.split('\n'));
    const expected = readHaplocheck(htmlPath!);

    const ancestors = (index: number) => {
      const names = new Set<string>();
      for (let at = index; at >= 0; at = tree.nodes[at].parent) names.add(tree.nodes[at].name);
      return names;
    };
    const rows = expected.map((row) => {
      const variants = set.calls.filter((call) => call.sample === row.id).map(annotateCall);
      const [best] = classify(tree, profileFromVariants(variants), 1).hits;
      return { ...row, ours: best.haplogroup, quality: best.quality.toFixed(3), lineage: ancestors(best.node) };
    });
    const clean = rows.filter((row) => row.status === 'NO');
    const exact = clean.filter((row) => row.ours === row.hgMajor);
    const deeper = clean.filter((row) => row.ours !== row.hgMajor && row.lineage.has(row.hgMajor));
    const differ = clean.filter((row) => !row.lineage.has(row.hgMajor));
    console.log(`${clean.length} uncontaminated samples: ${exact.length} same name, ${deeper.length} one level deeper in the Forensic Update tree, ${differ.length} different`);
    for (const row of [...deeper, ...differ]) console.log(`${row.id}: haplocheck ${row.hgMajor} (${row.hgMajorQ}), GeneKit ${row.ours} (${row.quality})`);
    expect(clean.length).toBeGreaterThan(0);
    expect(differ.map((row) => row.id)).toEqual([]);

    // Contamination: haplocheck's status (YES/NO) against GeneKit's check on the same calls.
    const verdicts = expected.map((row) => {
      const variants = set.calls.filter((call) => call.sample === row.id).map(annotateCall);
      const check = checkContamination(tree, variants);
      return { id: row.id, haplocheck: row.status, ours: check?.contaminated ? 'YES' : 'NO', level: check?.level ?? null, minor: check?.minor.haplogroup, expectedLevel: row.overallLevel };
    });
    const disagreements = verdicts.filter((v) => v.ours !== v.haplocheck);
    for (const v of verdicts.filter((x) => x.ours === 'YES' || x.haplocheck === 'YES')) {
      console.log(`${v.id}: haplocheck ${v.haplocheck} (level ${v.expectedLevel}), GeneKit ${v.ours} (level ${v.level?.toFixed(3)}, minor ${v.minor})`);
    }
    expect(disagreements.map((v) => v.id)).toEqual([]);
  }, 120_000);
});
