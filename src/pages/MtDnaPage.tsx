import { useId, useMemo, useRef, useState, type DragEvent, type ReactNode } from 'react';
import { MtDnaMap, type MapMark } from '../components/charts/MtDnaMap';
import { BAND_COLOUR, BAND_LABEL, STATUS_COLOUR } from '../components/charts/mtdnaColours';
import { Button } from '../components/ui/Button';
import { Stat } from '../components/ui/Stat';
import { HaplogroupCard } from '../components/mtdna/HaplogroupCard';
import { useClassification, usePhylotree } from '../lib/usePhylotree';
import { mergeCallSets, readMtCalls, type MtCallSet, type MtVariant } from '../core/mtdna/calls';
import { compareSamples, comparisonToTsv, countStatuses, STATUS_TEXT, type ComparisonStatus, type MtComparison } from '../core/mtdna/compare';
import { EXAMPLE_VCF } from '../core/mtdna/example';
import { sampleVariants, visibleComparisons, visibleVariants, type SortBy } from '../core/mtdna/view';
import { readMtCallsInWorker } from '../lib/readMtCallsInWorker';
import { checkContamination } from '../core/mtdna/contamination';
import { downloadFile } from '../lib/download';
import { downloadPng, downloadSvg } from '../lib/exportSvg';
import { fractionBand, summarise, variantsToTsv, type FractionBand } from '../core/mtdna/summary';
import { formatInteger, formatPercent, formatSize } from '../lib/format';
import { errorMessage } from '../lib/errorMessage';

const BANDS: FractionBand[] = ['homoplasmic', 'heteroplasmic', 'low-level', 'unknown'];
const STATUSES: ComparisonStatus[] = ['changed', 'only-first', 'only-second', 'shared'];
const SELECT = 'rounded-md border border-rule bg-card px-2 py-1.5 text-ink';

interface LoadedFile {
  name: string;
  size: number | null;
  set: MtCallSet;
}

const merge = (files: readonly LoadedFile[]) => mergeCallSets(files.map((file) => ({ source: file.name, set: file.set })));

interface Keyed {
  key: string;
  variant: MtVariant;
}

const percent = (fraction: number | null | undefined) => (fraction === null || fraction === undefined ? '—' : formatPercent(fraction));
const variantKey = (variant: MtVariant) => `${variant.position}:${variant.ref}>${variant.alt}`;
const pText = (p: number | null) => (p === null ? '' : p < 0.0001 ? ', p < 0.0001' : `, p = ${p.toFixed(4)}`);
const points = (change: number | null) => (change === null ? '—' : `${change > 0 ? '+' : change < 0 ? '−' : ''}${Math.abs(change * 100).toFixed(1)} pts`);
const sampleName = (name: string) => name || 'the sample';

function statusLabel(status: ComparisonStatus, first: string, second: string) {
  if (status === 'only-first') return `Only in ${sampleName(first)}`;
  if (status === 'only-second') return `Only in ${sampleName(second)}`;
  return STATUS_TEXT[status];
}


function Swatch({ colour, hollow = false }: { colour: string; hollow?: boolean }) {
  return <span aria-hidden="true" className="inline-block size-3 shrink-0 rounded-full" style={{ background: hollow ? '#ffffff' : colour, border: `1.5px solid ${colour}` }} />;
}

function Facts({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label="Selected variant" className="rounded-md border border-rule bg-card p-4">
      <h3 className="font-mono text-lg font-semibold">{title}</h3>
      <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">{children}</dl>
    </section>
  );
}

function Fact({ term, children, danger = false }: { term: string; children: ReactNode; danger?: boolean }) {
  return (
    <>
      <dt className="text-ink-soft">{term}</dt>
      <dd className={danger ? 'text-danger' : undefined}>{children}</dd>
    </>
  );
}

function Location({ loci, effects, notes }: { loci: string[]; effects: string[]; notes: string[] }) {
  return (
    <>
      <Fact term="Gene">{loci.length > 0 ? loci.join(', ') : 'Between genes'}</Fact>
      <Fact term="Protein effect">{effects.length > 0 ? effects.join('; ') : '—'}</Fact>
      {notes.length > 0 && <Fact term="Notes" danger>{notes.join('; ')}</Fact>}
    </>
  );
}

function Details({ variant }: { variant: MtVariant }) {
  return (
    <Facts title={variant.label}>
      <Fact term="Allele fraction">
        {percent(variant.alleleFraction)} <span className="text-ink-soft">({BAND_LABEL[fractionBand(variant.alleleFraction)]})</span>
      </Fact>
      <Fact term="Read depth">{variant.depth === null ? '—' : formatInteger(variant.depth)}</Fact>
      <Fact term="Filter">{variant.filter ?? '—'}</Fact>
      <Location loci={variant.loci} effects={variant.effects} notes={variant.notes} />
    </Facts>
  );
}

function ComparisonDetails({ row, first, second }: { row: MtComparison; first: string; second: string }) {
  const side = (variant: MtVariant | null) =>
    variant ? `${percent(variant.alleleFraction)}${variant.depth === null ? '' : `, depth ${formatInteger(variant.depth)}`}` : 'Not listed';
  return (
    <Facts title={row.label}>
      <Fact term={sampleName(first)}>{side(row.first)}</Fact>
      <Fact term={sampleName(second)}>{side(row.second)}</Fact>
      <Fact term="Change">{points(row.change)} <span className="text-ink-soft">({statusLabel(row.status, first, second)}{pText(row.pValue)})</span></Fact>
      <Location loci={row.loci} effects={row.effects} notes={row.notes} />
    </Facts>
  );
}

export default function MtDnaPage() {
  const fileInput = useRef<HTMLInputElement>(null);
  const mapRef = useRef<SVGSVGElement>(null);
  const sampleId = useId();
  const compareId = useId();
  const changeId = useId();
  const fractionId = useId();
  const sortId = useId();
  const [files, setFiles] = useState<LoadedFile[]>([]);
  const addMode = useRef(false);
  const merged = useMemo(() => (files.length > 0 ? merge(files) : null), [files]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [sample, setSample] = useState('');
  const [compareWith, setCompareWith] = useState('');
  const [changePercent, setChangePercent] = useState(10);
  const [onlyDifferences, setOnlyDifferences] = useState(false);
  const [minPercent, setMinPercent] = useState(0);
  const [hideHomoplasmic, setHideHomoplasmic] = useState(false);
  const [passOnly, setPassOnly] = useState(true);
  const [minDepth, setMinDepth] = useState(0);
  const depthId = useId();
  const [sortBy, setSortBy] = useState<SortBy>('position');
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  /** Replaces the loaded files, or adds to them. Adding keeps the chosen samples (names can gain a file suffix). */
  function accept(name: string, size: number | null, set: MtCallSet, add: boolean) {
    const next = add ? [...files, { name, size, set }] : [{ name, size, set }];
    const before = merged?.samples ?? [];
    const after = merge(next).samples;
    const carry = (old: string) => (add && before.includes(old) ? after[before.indexOf(old)] : '');
    setFiles(next);
    setSample(carry(sample) || after[0] || '');
    // After adding a file, start comparing against its first sample.
    setCompareWith(add ? (after[before.length] ?? carry(compareWith)) : '');
    setSelectedKey(null);
  }

  /** Reads one file at a time; a second drop while one is being read is ignored. */
  async function load(name: string, size: number | null, read: () => Promise<MtCallSet>, add = false) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      accept(name, size, await read(), add);
    } catch (problem) {
      setError(errorMessage(problem));
    } finally {
      setBusy(false);
    }
  }

  function loadFile(file: File | undefined, add = false) {
    if (file) void load(file.name, file.size, () => readMtCallsInWorker(file), add);
  }

  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    loadFile(event.dataTransfer.files[0]);
  };

  function removeFile(index: number) {
    const remaining = files.filter((_, i) => i !== index);
    setFiles(remaining);
    setSample(remaining.length > 0 ? (merge(remaining).samples[0] ?? '') : '');
    setCompareWith('');
    setSelectedKey(null);
  }

  const comparing = compareWith !== '' && compareWith !== sample;
  // Quality filters decide which calls are trusted (map, comparison and haplogroup); display filters only thin the view.
  const firstVariants = useMemo(() => (merged ? sampleVariants(merged.calls, sample, { passOnly, minDepth }) : []), [merged, sample, passOnly, minDepth]);
  const secondVariants = useMemo(
    () => (merged && comparing ? sampleVariants(merged.calls, compareWith, { passOnly, minDepth }) : []),
    [merged, comparing, compareWith, passOnly, minDepth],
  );
  const hiddenByQuality = merged ? merged.calls.filter((call) => call.sample === sample).length - firstVariants.length : 0;

  const single = useMemo<Keyed[]>(
    () => (comparing ? [] : visibleVariants(firstVariants, { minPercent, hideHomoplasmic, onlyDifferences: false }, sortBy).map((variant) => ({ key: variantKey(variant), variant }))),
    [comparing, firstVariants, minPercent, hideHomoplasmic, sortBy],
  );

  const compared = useMemo<MtComparison[]>(
    () => (comparing ? visibleComparisons(compareSamples(firstVariants, secondVariants, changePercent / 100), { minPercent, hideHomoplasmic, onlyDifferences }, sortBy) : []),
    [comparing, firstVariants, secondVariants, changePercent, minPercent, hideHomoplasmic, onlyDifferences, sortBy],
  );

  const marks = useMemo<MapMark[]>(() => {
    if (comparing) {
      return compared.map((row) => ({
        key: row.key,
        position: row.position,
        colour: STATUS_COLOUR[row.status],
        title: `${row.label}: ${sampleName(sample)} ${percent(row.first?.alleleFraction)}, ${sampleName(compareWith)} ${percent(row.second?.alleleFraction)}`,
        heads: [
          ...(row.first ? [{ fraction: row.first.alleleFraction, hollow: false }] : []),
          ...(row.second ? [{ fraction: row.second.alleleFraction, hollow: true }] : []),
        ],
      }));
    }
    return single.map(({ key, variant }) => ({
      key,
      position: variant.position,
      colour: BAND_COLOUR[fractionBand(variant.alleleFraction)],
      title: `${variant.label}${variant.alleleFraction === null ? '' : `, ${(variant.alleleFraction * 100).toFixed(1)}%`}`,
      heads: [{ fraction: variant.alleleFraction, hollow: variant.alleleFraction === null }],
    }));
  }, [comparing, compared, single, sample, compareWith]);

  const { tree, error: treeError } = usePhylotree(merged !== null);
  const firstHaplogroup = useClassification(tree, firstVariants);
  const secondHaplogroup = useClassification(tree, secondVariants);
  const firstContamination = useMemo(() => (tree ? checkContamination(tree, firstVariants) : undefined), [tree, firstVariants]);
  const secondContamination = useMemo(() => (tree && comparing ? checkContamination(tree, secondVariants) : undefined), [tree, comparing, secondVariants]);

  const summary = summarise(single.map(({ variant }) => variant));
  const counts = countStatuses(compared);
  const largestChange = compared.reduce<number | null>((largest, row) => (row.change === null ? largest : Math.max(largest ?? 0, Math.abs(row.change))), null);
  const mismatches = comparing
    ? compared.filter((row) => row.first?.refMatchesRcrs === false || row.second?.refMatchesRcrs === false).length
    : single.filter(({ variant }) => variant.refMatchesRcrs === false).length;
  const shownCount = comparing ? compared.length : single.length;
  const mapName = `genekit-mtdna-${(comparing ? `${sample}-vs-${compareWith}` : sample || 'map').replace(/[^\w.-]+/g, '_')}`;
  const selectedSingle = single.find((item) => item.key === selectedKey)?.variant ?? null;
  const selectedRow = compared.find((row) => row.key === selectedKey) ?? null;
  const select = (key: string | null) => setSelectedKey(key === selectedKey ? null : key);

  const exportTsv = () =>
    comparing
      ? downloadFile(comparisonToTsv(compared, sample, compareWith), 'genekit-mtdna-comparison.tsv', 'text/tab-separated-values')
      : downloadFile(variantsToTsv(single.map(({ variant }) => variant)), 'genekit-mtdna-variants.tsv', 'text/tab-separated-values');

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Heteroplasmy Map</h1>
      <p className="mt-1 text-ink-soft text-pretty">
        Plot mitochondrial variants around the 16,569 bp human mtDNA genome. Taller stems mean a larger share of reads
        carry the variant: heteroplasmy means a person carries a mix of mtDNA versions. Each variant is named, placed in
        its gene and, inside a protein gene, given its amino acid change. With several samples in one file, two can be
        compared, for example a mother and child.
      </p>

      <div
        onDrop={onDrop}
        onDragOver={(event) => event.preventDefault()}
        className="mt-6 flex flex-wrap items-center gap-3 rounded-md border border-rule bg-card p-4"
      >
        <Button variant="primary" onClick={() => { addMode.current = false; fileInput.current?.click(); }} disabled={busy}>Choose a VCF or Mutserve File…</Button>
        {merged && (
          <Button onClick={() => { addMode.current = true; fileInput.current?.click(); }} disabled={busy}>Add Another File…</Button>
        )}
        <Button onClick={() => void load('Example (made up)', null, () => readMtCalls(EXAMPLE_VCF.split('\n')))} disabled={busy}>Try the Example</Button>
        <input
          ref={fileInput}
          type="file"
          accept=".vcf,.gz,.txt,.tsv"
          className="hidden"
          aria-label="Choose a VCF or mutserve file"
          onChange={(event) => {
            loadFile(event.target.files?.[0], addMode.current);
            addMode.current = false;
            event.target.value = '';
          }}
        />
        <p className="min-w-0 flex-1 text-sm text-ink-soft text-pretty">
          Drop a file here, or choose one. VCF files (plain or .gz, one or many samples) and mutserve tables work. Whole-genome
          VCFs are fine: only the chrM rows are kept, and nothing is uploaded. To compare samples kept in separate files, add
          another file.
        </p>
      </div>

      <div role="status" className="mt-2 min-h-5 text-sm text-ink-soft">{busy ? 'Reading the file…' : ''}</div>
      {error && (
        <div role="alert" className="rounded-md border border-danger/40 bg-danger/5 p-3 text-sm text-danger">
          <p className="font-medium">This file could not be read{merged ? '. The files already loaded are still shown below.' : ''}</p>
          <p className="mt-1 text-pretty">{error}</p>
        </div>
      )}

      {merged && (
        <div className="mt-4 space-y-6">
          <ul className="space-y-1 text-sm text-ink-soft">
            {files.map((file, index) => (
              <li key={`${index}-${file.name}`} className="flex flex-wrap items-center gap-x-2">
                <span className="font-medium text-ink">{file.name}</span>
                <span>
                  {file.size !== null && `${formatSize(file.size)} · `}
                  {file.set.format === 'vcf' ? 'VCF' : 'mutserve table'} · {formatInteger(file.set.samples.length)} {file.set.samples.length === 1 ? 'sample' : 'samples'}
                  {file.set.skippedRecords > 0 && ` · ${formatInteger(file.set.skippedRecords)} rows on other chromosomes were skipped`}
                </span>
                {files.length > 1 && (
                  <button type="button" onClick={() => removeFile(index)} className="text-accent-strong underline" aria-label={`Remove ${file.name}`}>
                    Remove
                  </button>
                )}
              </li>
            ))}
          </ul>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-3 text-sm">
            {merged.samples.length > 1 && (
              <>
                <div className="flex items-center gap-2">
                  <label htmlFor={sampleId}>Sample</label>
                  <select id={sampleId} name="sample" value={sample} onChange={(event) => { setSample(event.target.value); setSelectedKey(null); }} className={`${SELECT} max-w-64`}>
                    {merged.samples.map((name) => <option key={name} value={name}>{name}</option>)}
                  </select>
                  <span className="text-ink-soft">{formatInteger(merged.samples.length)} samples</span>
                </div>
                <div className="flex items-center gap-2">
                  <label htmlFor={compareId}>Compare with</label>
                  <select id={compareId} name="compareWith" value={comparing ? compareWith : ''} onChange={(event) => { setCompareWith(event.target.value); setSelectedKey(null); }} className={`${SELECT} max-w-64`}>
                    <option value="">No comparison</option>
                    {merged.samples.filter((name) => name !== sample).map((name) => <option key={name} value={name}>{name}</option>)}
                  </select>
                </div>
              </>
            )}
            <div className="flex items-center gap-2">
              <label htmlFor={fractionId}>Hide variants below</label>
              <input
                id={fractionId}
                name="minPercent"
                type="number"
                min={0}
                max={100}
                step={1}
                value={minPercent}
                onChange={(event) => setMinPercent(Math.min(100, Math.max(0, Number(event.target.value) || 0)))}
                className={`${SELECT} w-20`}
              />
              <span>% of reads{comparing && ' in both samples'}</span>
            </div>
            <label className="flex items-center gap-2">
              <input type="checkbox" name="passOnly" checked={passOnly} onChange={(event) => setPassOnly(event.target.checked)} />
              Only calls that passed the caller’s filters (PASS)
            </label>
            <div className="flex items-center gap-2">
              <label htmlFor={depthId}>Minimum read depth</label>
              <input
                id={depthId}
                name="minDepth"
                type="number"
                min={0}
                step={10}
                value={minDepth}
                onChange={(event) => setMinDepth(Math.max(0, Number(event.target.value) || 0))}
                className={`${SELECT} w-24`}
              />
            </div>
            {hiddenByQuality > 0 && (
              <span className="text-ink-soft">{formatInteger(hiddenByQuality)} {hiddenByQuality === 1 ? 'call' : 'calls'} of {sampleName(sample)} left out by these quality filters (and from the haplogroup)</span>
            )}
            <label className="flex items-center gap-2">
              <input type="checkbox" name="hideHomoplasmic" checked={hideHomoplasmic} onChange={(event) => setHideHomoplasmic(event.target.checked)} />
              Hide homoplasmic variants{comparing ? ' that both samples share' : ' (the common differences from the reference)'}
            </label>
          </div>

          {comparing && (
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3 text-sm">
              <div className="flex items-center gap-2">
                <label htmlFor={changeId}>Count a level as changed from</label>
                <input
                  id={changeId}
                  name="changePercent"
                  type="number"
                  min={1}
                  max={100}
                  step={1}
                  value={changePercent}
                  onChange={(event) => setChangePercent(Math.min(100, Math.max(1, Number(event.target.value) || 1)))}
                  className={`${SELECT} w-20`}
                />
                <span>percentage points</span>
              </div>
              <label className="flex items-center gap-2">
                <input type="checkbox" name="onlyDifferences" checked={onlyDifferences} onChange={(event) => setOnlyDifferences(event.target.checked)} />
                Only show differences
              </label>
            </div>
          )}

          {comparing ? (
            <dl className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
              <Stat label="Variants shown" value={formatInteger(compared.length)} />
              <Stat label="In both" value={formatInteger(counts.shared)} />
              <Stat label="Level changed" value={formatInteger(counts.changed)} />
              <Stat label={`Only in ${sampleName(sample)}`} value={formatInteger(counts['only-first'])} />
              <Stat label={`Only in ${sampleName(compareWith)}`} value={formatInteger(counts['only-second'])} />
              <Stat label="Largest change" value={largestChange === null ? 'n/a' : points(largestChange).replace('+', '')} />
            </dl>
          ) : (
            <dl className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
              <Stat label="Variants shown" value={formatInteger(summary.total)} />
              <Stat label="Homoplasmic" value={formatInteger(summary.byBand.homoplasmic)} />
              <Stat label="Heteroplasmic" value={formatInteger(summary.byBand.heteroplasmic)} />
              <Stat label="Low level" value={formatInteger(summary.byBand['low-level'])} />
              <Stat label="In protein genes" value={formatInteger(summary.inProteinGenes)} />
              <Stat label="Mean depth" value={summary.meanDepth === null ? 'n/a' : formatInteger(Math.round(summary.meanDepth))} />
            </dl>
          )}
          {mismatches > 0 && (
            <p role="status" className="rounded-md border border-danger/40 bg-danger/5 p-3 text-sm text-danger text-pretty">
              {formatInteger(mismatches)} of these {mismatches === 1 ? 'variant has' : 'variants have'} a REF base that is not the rCRS base at that
              position. The file may use a different reference, so positions and amino acid changes could be off.
            </p>
          )}

          <section aria-labelledby="haplogroup-title">
            <h2 id="haplogroup-title" className="mb-2 text-lg font-semibold tracking-tight">Haplogroup</h2>
            {treeError ? (
              <p role="alert" className="text-sm text-danger">The haplogroup tree could not be loaded: {treeError}</p>
            ) : (
              <div className={`grid gap-4 ${comparing ? 'lg:grid-cols-2' : ''}`}>
                <HaplogroupCard sample={sample} result={firstHaplogroup} treeName={tree?.name ?? ''} contamination={firstContamination} />
                {comparing && <HaplogroupCard sample={compareWith} result={secondHaplogroup} treeName={tree?.name ?? ''} contamination={secondContamination} />}
              </div>
            )}
            {comparing && firstHaplogroup && secondHaplogroup && (
              <p className="mt-2 text-sm text-ink-soft text-pretty">
                {firstHaplogroup.hits[0].haplogroup === secondHaplogroup.hits[0].haplogroup
                  ? 'Both samples have the same haplogroup, as maternal relatives (such as a mother and child) should.'
                  : 'The two samples have different haplogroups. Maternal relatives share one, so for a mother and child this points to a sample swap, contamination, or a different mother. Unrelated people usually differ.'}
              </p>
            )}
          </section>

          <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <div>
              <MtDnaMap
                svgRef={mapRef}
                marks={marks}
                selectedKey={selectedKey}
                onSelect={select}
                title={comparing ? `Circular map comparing ${sampleName(sample)} with ${sampleName(compareWith)}, ${formatInteger(shownCount)} variants` : `Circular map of ${formatInteger(shownCount)} mitochondrial variants`}
              />
              <div className="mt-2 flex flex-wrap items-center justify-center gap-2 text-sm">
                <Button onClick={() => mapRef.current && downloadSvg(mapRef.current, `${mapName}.svg`)}>Download Map (SVG)</Button>
                <Button onClick={() => mapRef.current && void downloadPng(mapRef.current, `${mapName}.png`).catch((problem: unknown) => setError(errorMessage(problem)))}>
                  Download Map (PNG)
                </Button>
              </div>
            </div>
            <div className="space-y-4">
              <section aria-label="Legend" className="rounded-md border border-rule bg-card p-4 text-sm">
                <h3 className="font-semibold">Legend</h3>
                {comparing ? (
                  <ul className="mt-2 space-y-1">
                    {STATUSES.map((status) => (
                      <li key={status} className="flex items-center gap-2"><Swatch colour={STATUS_COLOUR[status]} />{statusLabel(status, sample, compareWith)}</li>
                    ))}
                    <li className="flex items-center gap-2 pt-1"><Swatch colour="#171717" />Filled head: {sampleName(sample)}</li>
                    <li className="flex items-center gap-2"><Swatch colour="#171717" hollow />Hollow head: {sampleName(compareWith)}</li>
                  </ul>
                ) : (
                  <ul className="mt-2 space-y-1">
                    {BANDS.map((band) => (
                      <li key={band} className="flex items-center gap-2"><Swatch colour={BAND_COLOUR[band]} hollow={band === 'unknown'} />{BAND_LABEL[band]}</li>
                    ))}
                  </ul>
                )}
                <p className="mt-3 text-ink-soft text-pretty">
                  Outer ring: genes on the forward strand. Inner ring: the reverse strand. Dark grey is protein-coding,
                  mid grey is rRNA, light grey is tRNA and blue is the control region. Positions are numbered clockwise
                  from 1 at the top.{' '}
                  {comparing
                    ? 'A variant only one sample lists counts as 0% in the other, but it may just have been below the caller\'s cut-off or had too few reads there, so check the depth before reading it as absent.'
                    : '10% is the usual reporting limit for heteroplasmy. Variants at 95% or more are present in nearly every copy.'}
                </p>
              </section>
              {selectedRow ? (
                <ComparisonDetails row={selectedRow} first={sample} second={compareWith} />
              ) : selectedSingle ? (
                <Details variant={selectedSingle} />
              ) : (
                <p className="text-sm text-ink-soft">Click a variant on the map or in the table to see its details.</p>
              )}
            </div>
          </div>

          <section aria-labelledby="table-title">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <h2 id="table-title" className="text-lg font-semibold tracking-tight">{comparing ? 'Comparison' : 'Variants'}</h2>
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <label htmlFor={sortId}>Sort by</label>
                <select id={sortId} name="sortBy" value={sortBy} onChange={(event) => setSortBy(event.target.value as SortBy)} className={SELECT}>
                  <option value="position">Position</option>
                  <option value="fraction">{comparing ? 'Size of change' : 'Allele fraction'}</option>
                </select>
                <Button onClick={exportTsv} disabled={shownCount === 0}>Download TSV</Button>
              </div>
            </div>
            <div className="max-h-128 overflow-auto rounded-md border border-rule bg-card">
              <table className="w-full min-w-3xl border-collapse text-sm">
                <caption className="sr-only">
                  {comparing ? `Variants in ${sampleName(sample)} and ${sampleName(compareWith)}` : `Mitochondrial variants for ${sample || 'the file'}`}
                </caption>
                <thead className="sticky top-0 bg-soft text-left">
                  <tr>
                    {(comparing
                      ? ['Variant', sampleName(sample), sampleName(compareWith), 'Change', 'Status', 'Gene', 'Protein effect']
                      : ['Variant', 'Allele fraction', 'Depth', 'Gene', 'Protein effect', 'Notes']
                    ).map((heading, index) => (
                      <th key={`${index}-${heading}`} scope="col" className="border-b border-rule p-2 font-medium">{heading}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {comparing
                    ? compared.map((row) => (
                        <Row key={row.key} label={row.label} selected={selectedKey === row.key} onSelect={() => select(row.key)}>
                          <td className="whitespace-nowrap p-2 tabular-nums">{row.first ? percent(row.first.alleleFraction) : 'Not listed'}</td>
                          <td className="whitespace-nowrap p-2 tabular-nums">{row.second ? percent(row.second.alleleFraction) : 'Not listed'}</td>
                          <td className="whitespace-nowrap p-2 tabular-nums">{points(row.change)}</td>
                          <td className="p-2">
                            <span className="flex items-center gap-2"><Swatch colour={STATUS_COLOUR[row.status]} />{statusLabel(row.status, sample, compareWith)}</span>
                          </td>
                          <td className="whitespace-nowrap p-2 font-mono">{row.loci.join(', ') || '—'}</td>
                          <td className="p-2">{row.effects.join('; ') || '—'}</td>
                        </Row>
                      ))
                    : single.map(({ key, variant }) => (
                        <Row key={key} label={variant.label} selected={selectedKey === key} onSelect={() => select(key)}>
                          <td className="whitespace-nowrap p-2 tabular-nums">{percent(variant.alleleFraction)}</td>
                          <td className="whitespace-nowrap p-2 tabular-nums">{variant.depth === null ? '—' : formatInteger(variant.depth)}</td>
                          <td className="whitespace-nowrap p-2 font-mono">{variant.loci.join(', ') || '—'}</td>
                          <td className="p-2">{variant.effects.join('; ') || '—'}</td>
                          <td className="p-2 text-danger">{variant.notes.join('; ')}</td>
                        </Row>
                      ))}
                </tbody>
              </table>
              {shownCount === 0 && <p className="p-3 text-sm text-ink-soft">No variants to show with these settings.</p>}
            </div>
          </section>
        </div>
      )}
    </>
  );
}

/** A table row whose variant name is a button (keyboard and screen readers); clicking anywhere on the row also works. */
function Row({ label, selected, onSelect, children }: { label: string; selected: boolean; onSelect(): void; children: ReactNode }) {
  return (
    // The row click is a mouse convenience; the button in the first cell is the accessible control.
    // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions
    <tr onClick={onSelect} className={`cursor-pointer border-b border-rule last:border-b-0 hover:bg-soft ${selected ? 'bg-accent-soft' : ''}`}>
      <td className="whitespace-nowrap p-2">
        <button
          type="button"
          aria-pressed={selected}
          onClick={(event) => {
            event.stopPropagation();
            onSelect();
          }}
          className="font-mono underline decoration-rule underline-offset-2 hover:decoration-ink"
        >
          {label}
        </button>
      </td>
      {children}
    </tr>
  );
}
