import { useEffect, useMemo, useState } from 'react';
import type { MtVariant } from '../core/mtdna/calls';
import { buildPhylotree, classify, profileFromVariants, type Classification, type Phylotree } from '../core/mtdna/haplogroup';
import { errorMessage } from './errorMessage';

let treePromise: Promise<Phylotree> | null = null;

/** Loads the bundled PhyloTree (about 90 kB compressed) the first time a haplogroup is needed. */
function loadTree() {
  treePromise ??= import('../core/mtdna/phylotree.generated')
    .then((data) => buildPhylotree(data.PHYLOTREE_NAME, data.PHYLOTREE_TREE, data.PHYLOTREE_WEIGHTS))
    .catch((error: unknown) => {
      // Forget the failure so the next attempt (a later page visit) loads again instead of failing forever.
      treePromise = null;
      throw error;
    });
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
