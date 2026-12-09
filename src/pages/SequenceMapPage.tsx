import { useId, useRef, useState } from 'react';
import { SequenceMapChart } from '../components/charts/SequenceMapChart';
import { SequenceInput } from '../components/sequence/SequenceInput';
import { hasInput, useInputSources } from '../components/sequence/useInputSources';
import { Button } from '../components/ui/Button';
import { buildSequenceMap, MAX_MAP_LENGTH, type SequenceMap } from '../core/viewer/sequenceMap';
import { errorMessage } from '../lib/errorMessage';
import { downloadPng, downloadSvg } from '../lib/exportSvg';
import { formatInteger } from '../lib/format';

const FIELD = 'rounded-md border border-rule bg-card px-2 py-1.5 text-ink';
const KIND_NAMES = { feature: 'Feature', orf: 'ORF', site: 'Cut site', motif: 'Motif' } as const;
/** A map file can be up to a few MB of text (GenBank adds annotation to the bases). */
const MAX_FILE_BYTES = MAX_MAP_LENGTH * 3;

export default function SequenceMapPage() {
  const sources = useInputSources();
  const { active } = sources;
  const ids = { orf: useId(), enzymes: useId(), motif: useId() };
  const svgRef = useRef<SVGSVGElement>(null);
  const [minOrfLength, setMinOrfLength] = useState(100);
  const [enzymes, setEnzymes] = useState('EcoRI, BamHI, HindIII');
  const [motif, setMotif] = useState('');
  const [map, setMap] = useState<SequenceMap | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function draw() {
    if (!active || !hasInput(active)) return;
    setBusy(true);
    setError('');
    try {
      if (active.kind === 'blob' && active.loaded.size > MAX_FILE_BYTES) throw new Error('This file is too large to draw. Cut out the region you need first.');
      const text = active.kind === 'blob' ? await active.loaded.blob.text() : active.text;
      setMap(buildSequenceMap(text, { minOrfLength, enzymes, motif }));
    } catch (problem) {
      setMap(null);
      setError(errorMessage(problem));
    } finally {
      setBusy(false);
    }
  }

  const fileName = `genekit-map-${(map?.name ?? 'sequence').replace(/[^\w.-]+/g, '_')}`;

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Sequence Map</h1>
      <p className="mt-1 text-ink-soft text-pretty">
        Draws one sequence as a linear map: its GenBank features (genes, CDS, RNAs), open reading frames, restriction cut
        sites and a motif, together on one ruler. Paste or load a GenBank record (or fetch one from NCBI) to see its
        annotation; FASTA works too. The first record is drawn, up to {formatInteger(MAX_MAP_LENGTH)} bases.
      </p>

      <div className="mt-6 space-y-4">
        <SequenceInput sources={sources} onRun={() => void draw()} />
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3 text-sm">
          <div className="flex items-center gap-2">
            <label htmlFor={ids.orf}>ORFs from (aa)</label>
            <input id={ids.orf} name="minOrfLength" type="number" min={0} max={100000} value={minOrfLength} onChange={(event) => setMinOrfLength(Math.max(0, Number(event.target.value) || 0))} className={`${FIELD} w-24`} />
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor={ids.enzymes}>Enzymes</label>
            <input id={ids.enzymes} name="enzymes" type="text" value={enzymes} onChange={(event) => setEnzymes(event.target.value)} autoComplete="off" spellCheck={false} className={`${FIELD} w-64`} />
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor={ids.motif}>Motif</label>
            <input id={ids.motif} name="motif" type="text" value={motif} onChange={(event) => setMotif(event.target.value)} placeholder="GAATTC…" autoComplete="off" spellCheck={false} className={`${FIELD} w-32 font-mono`} />
          </div>
          <Button variant="primary" onClick={() => void draw()} disabled={!hasInput(active) || busy}>Draw Map</Button>
        </div>
        <p className="text-sm text-ink-soft">Set ORFs to 0 to hide them; leave Enzymes or Motif empty to hide those tracks.</p>
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      </div>

      {map && (
        <section aria-labelledby="map-title" className="mt-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="map-title" className="text-lg font-semibold tracking-tight">{map.name}</h2>
            <div className="flex gap-2">
              <Button onClick={() => svgRef.current && downloadSvg(svgRef.current, `${fileName}.svg`)}>Download SVG</Button>
              <Button onClick={() => svgRef.current && void downloadPng(svgRef.current, `${fileName}.png`).catch((problem: unknown) => setError(errorMessage(problem)))}>Download PNG</Button>
            </div>
          </div>
          <div className="overflow-x-auto rounded-md border border-rule bg-card p-2">
            <div className="min-w-2xl">
              <SequenceMapChart map={map} svgRef={svgRef} />
            </div>
          </div>
          <div className="max-h-96 overflow-auto rounded-md border border-rule bg-card">
            <table className="w-full min-w-xl border-collapse text-sm">
              <caption className="sr-only">Everything on the map of {map.name}</caption>
              <thead className="sticky top-0 bg-soft text-left">
                <tr>
                  {['Track', 'Name', 'Start', 'End', 'Strand', 'Details'].map((heading) => (
                    <th key={heading} scope="col" className="border-b border-rule p-2 font-medium">{heading}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {map.items.map((item, i) => (
                  <tr key={`${item.kind}-${item.start}-${i}`} className="border-b border-rule last:border-b-0">
                    <td className="p-2">{KIND_NAMES[item.kind]}</td>
                    <td className="p-2 font-mono break-all">{item.label}</td>
                    <td className="p-2 tabular-nums">{formatInteger(item.start)}</td>
                    <td className="p-2 tabular-nums">{formatInteger(item.end)}</td>
                    <td className="p-2">{item.strand ?? '—'}</td>
                    <td className="p-2 text-ink-soft">{item.detail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {map.items.length === 0 && <p className="p-3 text-sm text-ink-soft">Nothing to show with these settings: no features, ORFs, cut sites or motif hits.</p>}
          </div>
        </section>
      )}
    </>
  );
}
