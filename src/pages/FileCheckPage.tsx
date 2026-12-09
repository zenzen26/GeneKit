import { useId, useRef, useState, type DragEvent } from 'react';
import { LengthChart } from '../components/charts/LengthChart';
import { QualityChart } from '../components/charts/QualityChart';
import { Button } from '../components/ui/Button';
import { Stat } from '../components/ui/Stat';
import { formatInteger, formatPercent, formatSize } from '../lib/format';
import { ENCODING_LABELS, formatStatsReport } from '../lib/scanReport';
import { useFileScan } from '../lib/useFileScan';
import { recentFiles } from '../lib/recentFiles';
import { RecentFiles } from '../components/sequence/RecentFiles';
import type { PreviewOutcome, StatsOutcome } from '../workers/scan';

const decimal = new Intl.NumberFormat('en', { maximumFractionDigits: 1 });
const ratio = new Intl.NumberFormat('en', { minimumFractionDigits: 2, maximumFractionDigits: 4 });

const KIND_LABELS = { fastq: 'FASTQ', fasta: 'FASTA', vcf: 'VCF', genbank: 'GenBank', gff: 'GFF', bed: 'BED', unknown: 'Unknown' } as const;
const MAX_ROWS = 12;

const range = ({ min, mean, max }: { min: number; mean: number; max: number }) => `${formatInteger(min)} / ${decimal.format(mean)} / ${formatInteger(max)}`;

/** A two-column count table (name, count), largest first, showing the first few. */
function CountsTable({ caption, heading, counts }: { caption: string; heading: string; counts: readonly [string, number][] }) {
  if (counts.length === 0) return null;
  return (
    <div className="overflow-x-auto rounded-md border border-rule bg-card">
      <table className="w-full border-collapse text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b border-rule text-left">
            <th scope="col" className="p-2 font-medium">{heading}</th>
            <th scope="col" className="p-2 text-right font-medium">Count</th>
          </tr>
        </thead>
        <tbody>
          {[...counts].sort(([, a], [, b]) => b - a).slice(0, MAX_ROWS).map(([name, count]) => (
            <tr key={name} className="border-b border-rule last:border-b-0">
              <td className="p-2 font-mono break-all">{name}</td>
              <td className="p-2 text-right tabular-nums">{formatInteger(count)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {counts.length > MAX_ROWS && <p className="border-t border-rule p-2 text-sm text-ink-soft">and {formatInteger(counts.length - MAX_ROWS)} more</p>}
    </div>
  );
}

function Problem({ outcome, partial }: { outcome: StatsOutcome | PreviewOutcome; partial: string }) {
  if (!outcome.error) return null;
  return (
    <div role="alert" className="rounded-md border border-danger/40 bg-danger/5 p-3 text-sm text-danger">
      <p className="font-medium">
        {outcome.error.line ? `Problem found at line ${formatInteger(outcome.error.line)}` : 'Problem found'}
      </p>
      <p className="mt-1 text-pretty">{outcome.error.message}</p>
      {outcome.kind !== 'unknown' && <p className="mt-1 text-ink-soft">{partial}</p>}
    </div>
  );
}

function StatsView({ fileName, outcome }: { fileName: string; outcome: StatsOutcome }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    await navigator.clipboard.writeText(formatStatsReport(fileName, outcome));
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <section aria-labelledby="stats-title" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="stats-title" className="text-xl font-semibold tracking-tight">
          {KIND_LABELS[outcome.kind]} Statistics
          <span className="ml-2 text-sm font-normal text-ink-soft">
            {fileName} · {formatSize(outcome.fileBytes)}{outcome.gzip ? ' · gzip' : ''}
          </span>
        </h2>
        {outcome.kind !== 'unknown' && (
          <div className="flex items-center gap-2">
            <span role="status" className="text-sm text-accent-strong">{copied ? 'Copied' : ''}</span>
            <Button onClick={() => void copy()}>Copy Summary</Button>
          </div>
        )}
      </div>

      <Problem
        outcome={outcome}
        partial={
          outcome.kind === 'fastq'
            ? `The numbers below cover the ${formatInteger(outcome.stats.reads)} reads read before the problem.`
            : outcome.kind === 'fasta'
              ? `The numbers below cover the ${formatInteger(outcome.stats.sequences)} sequences read before the problem.`
              : outcome.kind === 'vcf'
                ? `The numbers below cover the ${formatInteger(outcome.stats.variants)} variants read before the problem.`
                : outcome.kind === 'genbank'
                  ? `The numbers below cover the ${formatInteger(outcome.stats.records)} records read before the problem.`
                  : outcome.kind === 'gff'
                    ? `The numbers below cover the ${formatInteger(outcome.stats.features)} features read before the problem.`
                    : outcome.kind === 'bed'
                      ? `The numbers below cover the ${formatInteger(outcome.stats.intervals)} intervals read before the problem.`
                      : ''
        }
      />

      {outcome.kind === 'fastq' && (
        <>
          <dl className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
            <Stat label="Reads" value={formatInteger(outcome.stats.reads)} />
            <Stat label="Bases" value={formatInteger(outcome.stats.bases)} />
            <Stat label="Read length (min / mean / max)" value={`${formatInteger(outcome.stats.minLength)} / ${decimal.format(outcome.stats.meanLength)} / ${formatInteger(outcome.stats.maxLength)}`} />
            <Stat label="N50" value={formatInteger(outcome.stats.n50)} />
            <Stat label="GC content" value={formatPercent(outcome.stats.gcFraction)} />
            <Stat label="Bases at Q20 or better" value={formatPercent(outcome.stats.q20Fraction)} />
            <Stat label="Bases at Q30 or better" value={formatPercent(outcome.stats.q30Fraction)} />
            <Stat label="N bases" value={formatInteger(outcome.stats.nBases)} />
            <Stat label="Invalid bases" value={formatInteger(outcome.stats.invalidBases)} />
            <Stat label="Invalid quality characters" value={formatInteger(outcome.stats.badQualityChars)} />
          </dl>
          <p className="text-sm text-ink-soft">
            Quality encoding: <span className="font-medium text-ink">{ENCODING_LABELS[outcome.stats.encoding]}</span>
          </p>
          {outcome.stats.reads > 0 && (
            <div className="grid gap-6 lg:grid-cols-2">
              <QualityChart values={outcome.stats.meanQualityByPosition} capped={outcome.stats.positionsCapped} />
              <LengthChart histogram={outcome.stats.lengthHistogram} />
            </div>
          )}
        </>
      )}

      {outcome.kind === 'fasta' && (
        <>
          <dl className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
            <Stat label="Sequences" value={formatInteger(outcome.stats.sequences)} />
            <Stat label="Total length" value={formatInteger(outcome.stats.totalLength)} />
            <Stat label="Length (min / mean / max)" value={`${formatInteger(outcome.stats.minLength)} / ${decimal.format(outcome.stats.meanLength)} / ${formatInteger(outcome.stats.maxLength)}`} />
            <Stat label="N50" value={formatInteger(outcome.stats.n50)} />
            <Stat label="Type" value={outcome.stats.kind === 'nucleotide' ? 'Nucleotide' : outcome.stats.kind === 'protein' ? 'Protein' : 'Empty'} />
            {outcome.stats.gcFraction !== null && <Stat label="GC content" value={formatPercent(outcome.stats.gcFraction)} />}
            {outcome.stats.gcFraction !== null && <Stat label="N bases" value={formatInteger(outcome.stats.nBases)} />}
          </dl>
          {outcome.stats.sequences > 0 && <LengthChart histogram={outcome.stats.lengthHistogram} />}
        </>
      )}

      {outcome.kind === 'vcf' && (
        <>
          <dl className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
            <Stat label="Variants" value={formatInteger(outcome.stats.variants)} />
            <Stat label="SNVs" value={formatInteger(outcome.stats.byType.SNV)} />
            <Stat label="MNVs" value={formatInteger(outcome.stats.byType.MNV)} />
            <Stat label="Insertions" value={formatInteger(outcome.stats.byType.insertion)} />
            <Stat label="Deletions" value={formatInteger(outcome.stats.byType.deletion)} />
            <Stat label="Other indels" value={formatInteger(outcome.stats.byType.indel)} />
            <Stat label="Mixed or other" value={formatInteger(outcome.stats.byType.mixed + outcome.stats.byType.other)} />
            <Stat label="PASS" value={formatInteger(outcome.stats.pass)} />
            <Stat label="Not PASS" value={formatInteger(outcome.stats.notPass)} />
            <Stat label="Ts/Tv of SNVs" value={outcome.stats.tsTv === null ? 'n/a' : ratio.format(outcome.stats.tsTv)} />
            <Stat label="QUAL (min / max)" value={outcome.stats.minQual === null ? 'n/a' : `${decimal.format(outcome.stats.minQual)} / ${decimal.format(outcome.stats.maxQual ?? 0)}`} />
            <Stat label="Samples" value={formatInteger(outcome.stats.samples.length)} />
          </dl>
          <CountsTable caption="Variants per chromosome" heading="Chromosome" counts={outcome.stats.chromosomes} />
        </>
      )}

      {outcome.kind === 'genbank' && (
        <>
          <dl className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
            <Stat label="Records" value={formatInteger(outcome.stats.records)} />
            <Stat label="Total length" value={formatInteger(outcome.stats.totalLength)} />
            <Stat label="Length (min / mean / max)" value={range(outcome.stats.length)} />
            <Stat label="Features" value={formatInteger(outcome.stats.features)} />
            <Stat label="Molecule" value={outcome.stats.byMolecule.map(([name]) => name).join(', ') || 'n/a'} />
            <Stat label="Records without sequence" value={formatInteger(outcome.stats.withoutSequence)} />
          </dl>
          {outcome.stats.lengthMismatches.length > 0 && (
            <div role="alert" className="rounded-md border border-danger/40 bg-danger/5 p-3 text-sm text-danger">
              <p className="font-medium">Sequence length differs from the LOCUS line</p>
              <ul className="mt-1 list-disc pl-5">
                {outcome.stats.lengthMismatches.map((m) => (
                  <li key={m.name}>{m.name}: LOCUS says {formatInteger(m.declared)}, the sequence has {formatInteger(m.actual)}</li>
                ))}
              </ul>
            </div>
          )}
          <div className="grid gap-4 lg:grid-cols-2">
            <CountsTable caption="Features by type" heading="Feature type" counts={outcome.stats.featuresByType} />
            <CountsTable caption="Records by organism" heading="Organism" counts={outcome.stats.organisms} />
          </div>
        </>
      )}

      {outcome.kind === 'gff' && (
        <>
          <dl className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
            <Stat label="Format" value={outcome.stats.dialect === 'gtf' ? 'GTF' : 'GFF3'} />
            <Stat label="Features" value={formatInteger(outcome.stats.features)} />
            <Stat label="Feature types" value={formatInteger(outcome.stats.byType.length)} />
            <Stat label="Sequences" value={formatInteger(outcome.stats.bySequence.length)} />
            <Stat label="Length (min / mean / max)" value={range(outcome.stats.length)} />
            <Stat label="Plus / minus strand" value={`${formatInteger(outcome.stats.strands['+'])} / ${formatInteger(outcome.stats.strands['-'])}`} />
            <Stat label="Unstranded" value={formatInteger(outcome.stats.strands['.'] + outcome.stats.strands['?'])} />
          </dl>
          {outcome.stats.embeddedFasta && <p className="text-sm text-ink-soft">The file also has a ##FASTA section of sequences after the features; it was not read.</p>}
          <div className="grid gap-4 lg:grid-cols-2">
            <CountsTable caption="Features by type" heading="Feature type" counts={outcome.stats.byType} />
            <CountsTable caption="Features by sequence" heading="Sequence" counts={outcome.stats.bySequence} />
          </div>
        </>
      )}

      {outcome.kind === 'bed' && (
        <>
          <dl className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
            <Stat label="Intervals" value={formatInteger(outcome.stats.intervals)} />
            <Stat label="Chromosomes" value={formatInteger(outcome.stats.byChromosome.length)} />
            <Stat label="Total length (overlaps counted twice)" value={formatInteger(outcome.stats.length.total)} />
            <Stat label="Length (min / mean / max)" value={range(outcome.stats.length)} />
            <Stat label="Columns" value={outcome.stats.columns.min === outcome.stats.columns.max ? `BED${outcome.stats.columns.max}` : `${outcome.stats.columns.min} to ${outcome.stats.columns.max}`} />
            <Stat label="Plus / minus / no strand" value={`${formatInteger(outcome.stats.strands['+'])} / ${formatInteger(outcome.stats.strands['-'])} / ${formatInteger(outcome.stats.strands['.'] + outcome.stats.strands.none)}`} />
          </dl>
          <CountsTable caption="Intervals per chromosome" heading="Chromosome" counts={outcome.stats.byChromosome} />
        </>
      )}
    </section>
  );
}

function PreviewView({ fileName, outcome }: { fileName: string; outcome: PreviewOutcome }) {
  const hasQuality = outcome.kind === 'fastq';
  const isVcf = outcome.kind === 'vcf';
  const isAnnotation = outcome.kind === 'gff' || outcome.kind === 'bed';
  const shown = isVcf ? outcome.variants.length : isAnnotation ? outcome.features.length : outcome.records.length;
  return (
    <section aria-labelledby="preview-title" className="space-y-4">
      <h2 id="preview-title" className="text-xl font-semibold tracking-tight">
        First {outcome.kind === 'fastq' ? 'Reads' : isVcf ? 'Variants' : outcome.kind === 'gff' ? 'Features' : outcome.kind === 'bed' ? 'Intervals' : 'Records'}
        <span className="ml-2 text-sm font-normal text-ink-soft">{fileName}</span>
      </h2>
      <Problem outcome={outcome} partial={`Showing the ${formatInteger(shown)} records read before the problem.`} />
      {isVcf && outcome.variants.length > 0 && (
        <div className="overflow-x-auto rounded-md border border-rule bg-card">
          <table className="w-full min-w-xl border-collapse text-sm">
            <caption className="sr-only">First variants of {fileName}</caption>
            <thead>
              <tr className="border-b border-rule text-left">
                {['#', 'Chromosome', 'Position', 'Ref', 'Alt', 'QUAL', 'Filter', 'Type'].map((heading) => (
                  <th key={heading} scope="col" className="p-2 font-medium">{heading}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {outcome.variants.map((variant, i) => (
                <tr key={`${variant.chrom}-${variant.pos}-${i}`} className="border-b border-rule last:border-b-0 align-top">
                  <td className="p-2 tabular-nums text-ink-soft">{i + 1}</td>
                  <td className="p-2 font-mono whitespace-nowrap">{variant.chrom}</td>
                  <td className="p-2 tabular-nums">{formatInteger(variant.pos)}</td>
                  <td className="p-2 font-mono break-all">{variant.ref}</td>
                  <td className="p-2 font-mono break-all">{variant.alt}</td>
                  <td className="p-2 tabular-nums">{variant.qual ?? '.'}</td>
                  <td className="p-2">{variant.filter}</td>
                  <td className="p-2">{variant.type}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {isAnnotation && outcome.features.length > 0 && (
        <div className="overflow-x-auto rounded-md border border-rule bg-card">
          <table className="w-full min-w-xl border-collapse text-sm">
            <caption className="sr-only">First {outcome.kind === 'gff' ? 'features' : 'intervals'} of {fileName}</caption>
            <thead>
              <tr className="border-b border-rule text-left">
                {['#', outcome.kind === 'gff' ? 'Sequence' : 'Chromosome', 'Start', 'End', ...(outcome.kind === 'gff' ? ['Type'] : []), 'Strand', 'Name'].map((heading) => (
                  <th key={heading} scope="col" className="p-2 font-medium">{heading}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {outcome.features.map((row, i) => (
                <tr key={`${row.seqid}-${row.start}-${i}`} className="border-b border-rule last:border-b-0 align-top">
                  <td className="p-2 tabular-nums text-ink-soft">{i + 1}</td>
                  <td className="p-2 font-mono whitespace-nowrap">{row.seqid}</td>
                  <td className="p-2 tabular-nums">{formatInteger(row.start)}</td>
                  <td className="p-2 tabular-nums">{formatInteger(row.end)}</td>
                  {outcome.kind === 'gff' && <td className="p-2">{row.type}</td>}
                  <td className="p-2">{row.strand || '—'}</td>
                  <td className="p-2 font-mono break-all">{row.name || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {!isVcf && !isAnnotation && outcome.records.length > 0 && (
        <div className="overflow-x-auto rounded-md border border-rule bg-card">
          <table className="w-full min-w-xl border-collapse text-sm">
            <caption className="sr-only">First records of {fileName}</caption>
            <thead>
              <tr className="border-b border-rule text-left">
                <th scope="col" className="p-2 font-medium">#</th>
                <th scope="col" className="p-2 font-medium">ID</th>
                <th scope="col" className="p-2 text-right font-medium">Length</th>
                <th scope="col" className="p-2 font-medium">Sequence</th>
                {hasQuality && <th scope="col" className="p-2 font-medium">Quality</th>}
              </tr>
            </thead>
            <tbody>
              {outcome.records.map((record, i) => (
                <tr key={`${record.id}-${i}`} className="border-b border-rule last:border-b-0 align-top">
                  <td className="p-2 tabular-nums text-ink-soft">{i + 1}</td>
                  <td className="p-2 font-mono whitespace-nowrap">{record.id}</td>
                  <td className="p-2 text-right tabular-nums">{formatInteger(record.length)}</td>
                  <td className="p-2 font-mono break-all">{record.sequence}{record.length > record.sequence.length && '…'}</td>
                  {hasQuality && <td className="p-2 font-mono break-all">{record.quality}{record.length > (record.quality?.length ?? 0) && '…'}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {outcome.truncated && <p className="text-sm text-ink-soft">The rest of the file was not read.</p>}
    </section>
  );
}

export default function FileCheckPage() {
  const id = useId();
  const fileInput = useRef<HTMLInputElement>(null);
  const { state, run, cancel } = useFileScan();
  const [file, setFile] = useState<{ name: string; size: number; blob: Blob } | null>(null);
  const [previewCount, setPreviewCount] = useState(10);
  const running = state.status === 'running';

  function choose(next: File | undefined) {
    if (!next) return;
    setFile({ name: next.name, size: next.size, blob: next });
    void recentFiles.add({ name: next.name, size: next.size, source: 'file', blob: next });
  }

  function onDrop(event: DragEvent) {
    event.preventDefault();
    choose(event.dataTransfer.files[0]);
  }

  const percent = state.status === 'running' && state.total > 0 ? Math.min(100, Math.round((state.bytes / state.total) * 100)) : 0;
  const count = Math.min(1000, Math.max(1, Math.floor(previewCount) || 10));

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">File Check</h1>
      <p className="mt-1 text-ink-soft text-pretty">
        Check a FASTQ, FASTA, VCF, GenBank, GFF/GTF or BED file of any size, plain or gzipped. The file is read in a stream
        inside your browser, so memory stays low and nothing is uploaded.
      </p>

      <div className="mt-6 space-y-4">
        <div
          onDrop={onDrop}
          onDragOver={(event) => event.preventDefault()}
          className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-rule bg-card p-4"
        >
          <div className="min-w-0">
            <p className="text-sm font-medium">{file ? file.name : 'Drop a file here, or choose one'}</p>
            <p className="text-sm text-ink-soft">
              {file ? formatSize(file.size) : '.fastq, .fasta, .vcf, .gb, .gff, .gtf, .bed and their .gz versions'}
            </p>
          </div>
          <Button onClick={() => fileInput.current?.click()} disabled={running}>Choose File…</Button>
          <input
            ref={fileInput}
            type="file"
            accept=".fastq,.fq,.fasta,.fa,.fna,.fas,.vcf,.gb,.gbk,.genbank,.gff,.gff3,.gtf,.bed,.gz"
            aria-label="Choose a FASTQ, FASTA, VCF, GenBank, GFF or BED file"
            className="hidden"
            onChange={(event) => {
              choose(event.target.files?.[0]);
              event.target.value = '';
            }}
          />
        </div>

        <RecentFiles current={file} onPick={(recent) => setFile({ name: recent.name, size: recent.size, blob: recent.blob })} />

        <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
          <Button variant="primary" disabled={!file || running} onClick={() => file && run({ file: file.blob, name: file.name, mode: 'stats' })}>
            Compute Stats
          </Button>
          <div className="flex items-center gap-2">
            <Button disabled={!file || running} onClick={() => file && run({ file: file.blob, name: file.name, mode: 'preview', count })}>Preview First</Button>
            <label htmlFor={id} className="sr-only">Number of records to preview</label>
            <input
              id={id}
              name="previewCount"
              type="number"
              inputMode="numeric"
              min={1}
              max={1000}
              value={previewCount}
              onChange={(event) => setPreviewCount(Number(event.target.value))}
              className="w-20 rounded-md border border-rule bg-card px-2 py-2 text-sm tabular-nums"
            />
            <span className="text-sm text-ink-soft">records</span>
          </div>
          {running && <Button onClick={cancel}>Cancel</Button>}
        </div>

        <div role="status" aria-live="polite" className="min-h-6 text-sm">
          {state.status === 'running' && (
            <div className="flex items-center gap-3">
              <progress value={state.task === 'stats' ? percent : undefined} max={100} aria-label="Progress" className="h-2 w-full accent-ink" />
              <span className="tabular-nums text-ink-soft">
                {state.task === 'stats' ? `${percent}%` : 'Reading…'} · {formatSize(state.bytes)} of {formatSize(state.total)}
              </span>
            </div>
          )}
          {state.status === 'cancelled' && <span className="text-ink-soft">Cancelled.</span>}
          {state.status === 'failed' && <span role="alert" className="text-danger">{state.message}</span>}
        </div>

        {state.status === 'stats' && <StatsView fileName={state.fileName} outcome={state.outcome} />}
        {state.status === 'preview' && <PreviewView fileName={state.fileName} outcome={state.outcome} />}
      </div>
    </>
  );
}
