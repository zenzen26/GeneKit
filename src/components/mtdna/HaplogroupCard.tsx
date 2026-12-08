import { useEffect, useMemo, useState } from 'react';
import type { MtVariant } from '../../core/mtdna/calls';
import { buildPhylotree, classify, profileFromVariants, PROFILE_FROM, type Classification, type Phylotree } from '../../core/mtdna/haplogroup';
import { errorMessage } from '../../lib/errorMessage';

/** Haplogrep warns at this quality or below. */
export const QUALITY_WARNING = 0.9;

let treePromise: Promise<Phylotree> | null = null;

/** Loads the bundled PhyloTree (about 90 kB compressed) the first time a haplogroup is needed. */
function loadTree() {
  treePromise ??= import('../../core/mtdna/phylotree.generated').then((data) => buildPhylotree(data.PHYLOTREE_NAME, data.PHYLOTREE_TREE, data.PHYLOTREE_WEIGHTS));
  return treePromise;
}

export function usePhylotree(enabled: boolean) {
  const [tree, setTree] = useState<Phylotree | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!enabled || tree) return;
    let live = true;
    loadTree().then(
      (loaded) => live && setTree(loaded),
      (problem: unknown) => live && setError(errorMessage(problem)),
    );
    return () => {
      live = false;
    };
  }, [enabled, tree]);
  return { tree, error };
}

export function useClassification(tree: Phylotree | null, variants: readonly MtVariant[]): Classification | null {
  return useMemo(() => (tree ? classify(tree, profileFromVariants(variants), 5) : null), [tree, variants]);
}

const asPercent = (quality: number) => `${(quality * 100).toFixed(1)}%`;

function VariantList({ label, items, empty }: { label: string; items: string[]; empty: string }) {
  return (
    <>
      <dt className="text-ink-soft">{label}</dt>
      <dd className={items.length > 0 ? 'font-mono' : undefined}>{items.length > 0 ? items.join(' ') : empty}</dd>
    </>
  );
}

export function HaplogroupCard({ sample, result, treeName }: { sample: string; result: Classification | null; treeName: string }) {
  if (!result) return <section aria-label={`Haplogroup of ${sample}`} className="rounded-md border border-rule bg-card p-4 text-sm text-ink-soft">Working out the haplogroup…</section>;
  const [best, ...others] = result.hits;
  const low = best.quality <= QUALITY_WARNING;
  return (
    <section aria-label={`Haplogroup of ${sample}`} className="rounded-md border border-rule bg-card p-4 text-sm">
      <p className="text-ink-soft">Haplogroup{sample ? ` of ${sample}` : ''}</p>
      <p className="mt-1 flex flex-wrap items-baseline gap-x-3">
        <span className="font-mono text-2xl font-semibold">{best.haplogroup}</span>
        <span className={low ? 'text-danger' : 'text-ink-soft'}>quality {asPercent(best.quality)}</span>
      </p>
      {low && (
        <p className="mt-2 text-danger text-pretty">
          At or below 90%, where Haplogrep warns. The call may be uncertain: low coverage, contamination, missing
          variants, or a lineage the tree does not have.
        </p>
      )}
      <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
        <dt className="text-ink-soft">Next best</dt>
        <dd>{others.map((hit) => `${hit.haplogroup} (${asPercent(hit.quality)})`).join(', ') || '—'}</dd>
        <VariantList label="Expected, not found" items={result.missing} empty="None" />
        <VariantList label="Not explained" items={result.extra} empty="None" />
      </dl>
      <p className="mt-3 text-xs text-ink-soft text-pretty">
        From {result.profile.length} variants at {PROFILE_FROM * 100}% or more of reads. {treeName}, scored the way Haplogrep 3 does
        (Kulczynski measure, phylogenetic weights). "Not explained" variants are usually private mutations; many of them
        can also mean a wrong call.
      </p>
    </section>
  );
}
