import { useId, useMemo, useRef, useState, type DragEvent } from 'react';
import { BAND_COLOUR, BAND_LABEL, MtDnaMap } from '../components/charts/MtDnaMap';
import { Button } from '../components/ui/Button';
import { Stat } from '../components/ui/Stat';
import { annotateCall, readMtCalls, type MtCallSet, type MtVariant } from '../core/mtdna/calls';
import { EXAMPLE_VCF } from '../core/mtdna/example';
import { openLines } from '../core/parse/openLines';
import { fractionBand, summarise, variantsToTsv, type FractionBand } from '../core/mtdna/summary';
import { formatInteger, formatPercent, formatSize } from '../lib/format';

const BANDS: FractionBand[] = ['homoplasmic', 'heteroplasmic', 'low-level', 'unknown'];
const SELECT = 'rounded-md border border-rule bg-card px-2 py-1.5 text-ink';

interface Loaded {
  name: string;
  size: number | null;
  set: MtCallSet;
}

const percent = (fraction: number | null) => (fraction === null ? '—' : formatPercent(fraction));

function download(text: string, name: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/tab-separated-values' }));
  Object.assign(document.createElement('a'), { href: url, download: name }).click();
  URL.revokeObjectURL(url);
}

function Details({ variant }: { variant: MtVariant }) {
  return (
    <section aria-label="Selected variant" className="rounded-md border border-rule bg-card p-4">
      <h3 className="font-mono text-lg font-semibold">{variant.label}</h3>
      <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
        <dt className="text-ink-soft">Allele fraction</dt>
        <dd>{percent(variant.alleleFraction)} <span className="text-ink-soft">({BAND_LABEL[fractionBand(variant.alleleFraction)]})</span></dd>
        <dt className="text-ink-soft">Read depth</dt>
        <dd>{variant.depth === null ? '—' : formatInteger(variant.depth)}</dd>
        <dt className="text-ink-soft">Filter</dt>
        <dd>{variant.filter ?? '—'}</dd>
        <dt className="text-ink-soft">Gene</dt>
        <dd>{variant.loci.length > 0 ? variant.loci.join(', ') : 'Between genes'}</dd>
        <dt className="text-ink-soft">Protein effect</dt>
        <dd>{variant.effects.length > 0 ? variant.effects.join('; ') : '—'}</dd>
        {variant.notes.length > 0 && (
          <>
            <dt className="text-ink-soft">Notes</dt>
            <dd className="text-danger">{variant.notes.join('; ')}</dd>
          </>
        )}
      </dl>
    </section>
  );
}

export default function MtDnaPage() {
  const fileInput = useRef<HTMLInputElement>(null);
  const sampleId = useId();
  const fractionId = useId();
  const sortId = useId();
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [sample, setSample] = useState('');
  const [minPercent, setMinPercent] = useState(0);
  const [hideHomoplasmic, setHideHomoplasmic] = useState(false);
  const [sortBy, setSortBy] = useState<'position' | 'fraction'>('position');
  const [selected, setSelected] = useState<MtVariant | null>(null);

  async function accept(name: string, size: number | null, lines: AsyncIterable<string> | Iterable<string>) {
    setBusy(true);
    setError('');
    try {
      const set = await readMtCalls(lines);
      setLoaded({ name, size, set });
      setSample(set.samples[0] ?? '');
      setSelected(null);
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : String(problem));
    } finally {
      setBusy(false);
    }
  }

  async function loadFile(file: File | undefined) {
    if (!file) return;
    try {
      const { lines } = await openLines(file);
      await accept(file.name, file.size, lines);
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : String(problem));
    }
  }

  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    void loadFile(event.dataTransfer.files[0]);
  };

  const all = useMemo(
    () => (loaded ? loaded.set.calls.filter((call) => call.sample === sample).map(annotateCall) : []),
    [loaded, sample],
  );
  const shown = useMemo(() => {
    const kept = all.filter(
      (variant) =>
        (variant.alleleFraction === null || variant.alleleFraction * 100 >= minPercent) &&
        !(hideHomoplasmic && fractionBand(variant.alleleFraction) === 'homoplasmic'),
    );
    return kept.sort((a, b) => (sortBy === 'fraction' ? (b.alleleFraction ?? -1) - (a.alleleFraction ?? -1) : a.position - b.position));
  }, [all, minPercent, hideHomoplasmic, sortBy]);
  const summary = summarise(shown);
  const mismatches = shown.filter((variant) => variant.refMatchesRcrs === false).length;

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Heteroplasmy Map</h1>
      <p className="mt-1 text-ink-soft text-pretty">
        Plot mitochondrial variants around the 16,569 bp human mtDNA genome. Taller stems mean a larger share of reads
        carry the variant: heteroplasmy means a person carries a mix of mtDNA versions. Each variant is named, placed in
        its gene and, inside a protein gene, given its amino acid change.
      </p>

      <div
        onDrop={onDrop}
        onDragOver={(event) => event.preventDefault()}
        className="mt-6 flex flex-wrap items-center gap-3 rounded-md border border-rule bg-card p-4"
      >
        <Button variant="primary" onClick={() => fileInput.current?.click()} disabled={busy}>Choose a VCF or Mutserve File…</Button>
        <Button onClick={() => void accept('Example (made up)', null, EXAMPLE_VCF.split('\n'))} disabled={busy}>Try the Example</Button>
        <input
          ref={fileInput}
          type="file"
          accept=".vcf,.gz,.txt,.tsv"
          className="hidden"
          aria-label="Choose a VCF or mutserve file"
          onChange={(event) => {
            void loadFile(event.target.files?.[0]);
            event.target.value = '';
          }}
        />
        <p className="min-w-0 flex-1 text-sm text-ink-soft text-pretty">
          Drop a file here, or choose one. VCF files (plain or .gz, one or many samples) and mutserve tables work. Whole-genome
          VCFs are fine: only the chrM rows are kept, and nothing is uploaded.
        </p>
      </div>

      <div role="status" className="mt-2 min-h-5 text-sm text-ink-soft">{busy ? 'Reading the file…' : ''}</div>
      {error && (
        <div role="alert" className="rounded-md border border-danger/40 bg-danger/5 p-3 text-sm text-danger">
          <p className="font-medium">This file could not be read</p>
          <p className="mt-1 text-pretty">{error}</p>
        </div>
      )}

      {loaded && !error && (
        <div className="mt-4 space-y-6">
          <p className="text-sm text-ink-soft">
            <span className="font-medium text-ink">{loaded.name}</span>
            {loaded.size !== null && ` · ${formatSize(loaded.size)}`} · {loaded.set.format === 'vcf' ? 'VCF' : 'mutserve table'}
            {loaded.set.skippedRecords > 0 && ` · ${formatInteger(loaded.set.skippedRecords)} rows on other chromosomes were skipped`}
          </p>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-3 text-sm">
            {loaded.set.samples.length > 1 && (
              <div className="flex items-center gap-2">
                <label htmlFor={sampleId}>Sample</label>
                <select id={sampleId} name="sample" value={sample} onChange={(event) => { setSample(event.target.value); setSelected(null); }} className={`${SELECT} max-w-64`}>
                  {loaded.set.samples.map((name) => <option key={name} value={name}>{name}</option>)}
                </select>
                <span className="text-ink-soft">{formatInteger(loaded.set.samples.length)} samples</span>
              </div>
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
              <span>% of reads</span>
            </div>
            <label className="flex items-center gap-2">
              <input type="checkbox" name="hideHomoplasmic" checked={hideHomoplasmic} onChange={(event) => setHideHomoplasmic(event.target.checked)} />
              Hide homoplasmic variants (the common differences from the reference)
            </label>
          </div>

          <dl className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
            <Stat label="Variants shown" value={formatInteger(summary.total)} />
            <Stat label="Homoplasmic" value={formatInteger(summary.byBand.homoplasmic)} />
            <Stat label="Heteroplasmic" value={formatInteger(summary.byBand.heteroplasmic)} />
            <Stat label="Low level" value={formatInteger(summary.byBand['low-level'])} />
            <Stat label="In protein genes" value={formatInteger(summary.inProteinGenes)} />
            <Stat label="Mean depth" value={summary.meanDepth === null ? 'n/a' : formatInteger(Math.round(summary.meanDepth))} />
          </dl>
          {mismatches > 0 && (
            <p role="status" className="rounded-md border border-danger/40 bg-danger/5 p-3 text-sm text-danger text-pretty">
              {formatInteger(mismatches)} of these {mismatches === 1 ? 'variant has' : 'variants have'} a REF base that is not the rCRS base at that
              position. The file may use a different reference, so positions and amino acid changes could be off.
            </p>
          )}

          <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <div>
              <MtDnaMap variants={shown} selected={selected} onSelect={setSelected} title={`Circular map of ${formatInteger(shown.length)} mitochondrial variants`} />
            </div>
            <div className="space-y-4">
              <section aria-label="Legend" className="rounded-md border border-rule bg-card p-4 text-sm">
                <h3 className="font-semibold">Legend</h3>
                <ul className="mt-2 space-y-1">
                  {BANDS.map((band) => (
                    <li key={band} className="flex items-center gap-2">
                      <span aria-hidden="true" className="inline-block size-3 rounded-full" style={{ background: band === 'unknown' ? '#ffffff' : BAND_COLOUR[band], border: `1.5px solid ${BAND_COLOUR[band]}` }} />
                      {BAND_LABEL[band]}
                    </li>
                  ))}
                </ul>
                <p className="mt-3 text-ink-soft text-pretty">
                  Outer ring: genes on the forward strand. Inner ring: the reverse strand. Dark grey is protein-coding,
                  mid grey is rRNA, light grey is tRNA and blue is the control region. Positions are numbered clockwise
                  from 1 at the top. 10% is the usual reporting limit for heteroplasmy. Variants at 95% or more are present in nearly every copy.
                </p>
              </section>
              {selected ? <Details variant={selected} /> : <p className="text-sm text-ink-soft">Click a variant on the map or in the table to see its details.</p>}
            </div>
          </div>

          <section aria-labelledby="table-title">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <h2 id="table-title" className="text-lg font-semibold tracking-tight">Variants</h2>
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <label htmlFor={sortId}>Sort by</label>
                <select id={sortId} name="sortBy" value={sortBy} onChange={(event) => setSortBy(event.target.value as 'position' | 'fraction')} className={SELECT}>
                  <option value="position">Position</option>
                  <option value="fraction">Allele fraction</option>
                </select>
                <Button onClick={() => download(variantsToTsv(shown), 'genekit-mtdna-variants.tsv')} disabled={shown.length === 0}>Download TSV</Button>
              </div>
            </div>
            <div className="max-h-128 overflow-auto rounded-md border border-rule bg-card">
              <table className="w-full min-w-3xl border-collapse text-sm">
                <caption className="sr-only">Mitochondrial variants for {sample || 'the file'}</caption>
                <thead className="sticky top-0 bg-soft text-left">
                  <tr>
                    {['Variant', 'Allele fraction', 'Depth', 'Gene', 'Protein effect', 'Notes'].map((heading) => (
                      <th key={heading} scope="col" className="border-b border-rule p-2 font-medium">{heading}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {shown.map((variant, index) => (
                    <tr
                      key={`${variant.position}-${variant.alt}-${index}`}
                      onClick={() => setSelected(selected === variant ? null : variant)}
                      aria-selected={selected === variant}
                      className={`cursor-pointer border-b border-rule last:border-b-0 hover:bg-soft ${selected === variant ? 'bg-accent-soft' : ''}`}
                    >
                      <td className="p-2 font-mono">{variant.label}</td>
                      <td className="p-2 tabular-nums">{percent(variant.alleleFraction)}</td>
                      <td className="p-2 tabular-nums">{variant.depth === null ? '—' : formatInteger(variant.depth)}</td>
                      <td className="p-2 font-mono">{variant.loci.join(', ') || '—'}</td>
                      <td className="p-2">{variant.effects.join('; ') || '—'}</td>
                      <td className="p-2 text-danger">{variant.notes.join('; ')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {shown.length === 0 && <p className="p-3 text-sm text-ink-soft">No variants to show with these settings.</p>}
            </div>
          </section>
        </div>
      )}
    </>
  );
}
