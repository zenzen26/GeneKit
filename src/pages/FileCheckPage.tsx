import { useId, useRef, useState, type DragEvent } from 'react';
import { LengthChart } from '../components/charts/LengthChart';
import { QualityChart } from '../components/charts/QualityChart';
import { Button } from '../components/ui/Button';
import { formatInteger, formatPercent, formatSize } from '../lib/format';
import { ENCODING_LABELS, formatStatsReport } from '../lib/scanReport';
import { useFileScan } from '../lib/useFileScan';
import type { PreviewOutcome, StatsOutcome } from '../workers/scan';

const decimal = new Intl.NumberFormat('en', { maximumFractionDigits: 1 });
const ratio = new Intl.NumberFormat('en', { minimumFractionDigits: 2, maximumFractionDigits: 4 });

const KIND_LABELS = { fastq: 'FASTQ', fasta: 'FASTA', vcf: 'VCF', unknown: 'Unknown' } as const;
const MAX_CHROMOSOMES = 12;

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-rule bg-card p-3">
      <dt className="text-sm text-ink-soft">{label}</dt>
      <dd className="mt-0.5 text-lg font-semibold tabular-nums">{value}</dd>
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
          {outcome.stats.sequences > 0 && <div className="max-w-3xl"><LengthChart histogram={outcome.stats.lengthHistogram} /></div>}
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
          {outcome.stats.chromosomes.length > 0 && (
            <div className="max-w-md overflow-x-auto rounded-md border border-rule bg-card">
              <table className="w-full border-collapse text-sm">
                <caption className="sr-only">Variants per chromosome</caption>
                <thead>
                  <tr className="border-b border-rule text-left">
                    <th scope="col" className="p-2 font-medium">Chromosome</th>
                    <th scope="col" className="p-2 text-right font-medium">Variants</th>
                  </tr>
                </thead>
                <tbody>
                  {[...outcome.stats.chromosomes].sort(([, a], [, b]) => b - a).slice(0, MAX_CHROMOSOMES).map(([chrom, count]) => (
                    <tr key={chrom} className="border-b border-rule last:border-b-0">
                      <td className="p-2 font-mono">{chrom}</td>
                      <td className="p-2 text-right tabular-nums">{formatInteger(count)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {outcome.stats.chromosomes.length > MAX_CHROMOSOMES && (
                <p className="border-t border-rule p-2 text-sm text-ink-soft">
                  and {formatInteger(outcome.stats.chromosomes.length - MAX_CHROMOSOMES)} more
                </p>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}

function PreviewView({ fileName, outcome }: { fileName: string; outcome: PreviewOutcome }) {
  const hasQuality = outcome.kind === 'fastq';
  const isVcf = outcome.kind === 'vcf';
  const shown = isVcf ? outcome.variants.length : outcome.records.length;
  return (
    <section aria-labelledby="preview-title" className="space-y-4">
      <h2 id="preview-title" className="text-xl font-semibold tracking-tight">
        First {outcome.kind === 'fastq' ? 'Reads' : isVcf ? 'Variants' : 'Records'}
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
      {!isVcf && outcome.records.length > 0 && (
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
  const [file, setFile] = useState<File | null>(null);
  const [previewCount, setPreviewCount] = useState(10);
  const running = state.status === 'running';

  function choose(next: File | undefined) {
    if (next) setFile(next);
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
      <p className="mt-1 max-w-prose text-ink-soft text-pretty">
        Check a FASTQ, FASTA or VCF file of any size, plain or gzipped. The file is read in a stream inside your browser, so
        memory stays low and nothing is uploaded.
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
              {file ? formatSize(file.size) : '.fastq, .fq, .fasta, .fa, .fna, .vcf and their .gz versions'}
            </p>
          </div>
          <Button onClick={() => fileInput.current?.click()} disabled={running}>Choose File…</Button>
          <input
            ref={fileInput}
            type="file"
            accept=".fastq,.fq,.fasta,.fa,.fna,.fas,.vcf,.gz"
            aria-label="Choose a FASTQ, FASTA or VCF file"
            className="hidden"
            onChange={(event) => {
              choose(event.target.files?.[0]);
              event.target.value = '';
            }}
          />
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
          <Button variant="primary" disabled={!file || running} onClick={() => file && run({ file, mode: 'stats' })}>
            Compute Stats
          </Button>
          <div className="flex items-center gap-2">
            <Button disabled={!file || running} onClick={() => file && run({ file, mode: 'preview', count })}>Preview First</Button>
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
              <progress value={state.task === 'stats' ? percent : undefined} max={100} aria-label="Progress" className="h-2 w-full max-w-md accent-ink" />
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
