import type { ContaminationCheck } from '../../core/mtdna/contamination';
import { PROFILE_FROM, QUALITY_WARNING, type Classification } from '../../core/mtdna/haplogroup';

const asPercent = (quality: number) => `${(quality * 100).toFixed(1)}%`;

function VariantList({ label, items, empty }: { label: string; items: string[]; empty: string }) {
  return (
    <>
      <dt className="text-ink-soft">{label}</dt>
      <dd className={items.length > 0 ? 'font-mono' : undefined}>{items.length > 0 ? items.join(' ') : empty}</dd>
    </>
  );
}

/** The contamination line: a second haplogroup in the heteroplasmic sites, or why there is no sign of one. */
function Contamination({ check }: { check: ContaminationCheck | null | undefined }) {
  if (check === undefined) return null;
  if (check === null) return <p className="mt-3 text-ink-soft text-pretty">No heteroplasmic sites, so contamination cannot be checked.</p>;
  if (!check.contaminated) {
    return (
      <p className="mt-3 text-ink-soft text-pretty">
        No sign of contamination: the {check.heteroplasmicSites} heteroplasmic {check.heteroplasmicSites === 1 ? 'site does' : 'sites do'} not point to a second haplogroup.
      </p>
    );
  }
  return (
    <p role="note" className="mt-3 rounded-md border border-danger/40 bg-danger/5 p-2 text-danger text-pretty">
      Possible contamination or a sample mix: the minor alleles fit a second haplogroup, {check.minor.haplogroup} ({check.distance} steps from{' '}
      {check.major.haplogroup}), at about {((check.level ?? 0) * 100).toFixed(1)}% of reads, backed by {check.supportingMajor + check.supportingMinor} haplogroup-defining
      heteroplasmic sites. Checked the way haplocheck does.
    </p>
  );
}

export function HaplogroupCard({ sample, result, treeName, contamination }: { sample: string; result: Classification | null; treeName: string; contamination?: ContaminationCheck | null }) {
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
      <Contamination check={contamination} />
      <p className="mt-3 text-xs text-ink-soft text-pretty">
        From {result.profile.length} variants at {PROFILE_FROM * 100}% or more of reads. {treeName}, scored the way Haplogrep 3 does
        (Kulczynski measure, phylogenetic weights). "Not explained" variants are usually private mutations; many of them
        can also mean a wrong call.
      </p>
    </section>
  );
}
