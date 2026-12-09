import type { Ref } from 'react';
import { packRows, type MapItem, type SequenceMap } from '../../core/viewer/sequenceMap';

const WIDTH = 1000;
const MARGIN = 20;
const ROW = 18;
const BAR = 11;
const INNER = WIDTH - 2 * MARGIN;

const FEATURE_FILL: Record<string, string> = { gene: '#a3a3a3', CDS: '#404040', rRNA: '#737373', tRNA: '#737373', misc_feature: '#d4d4d4' };
const ORF_FILL = '#1d4ed8';
const SITE_STROKE = '#b42318';
const MOTIF_FILL = '#a16207';

/** A rounded-down "nice" tick step (1, 2 or 5 × 10ⁿ) giving about 10 ticks. */
function tickStep(length: number): number {
  const raw = length / 10;
  const power = 10 ** Math.floor(Math.log10(raw));
  return [1, 2, 5, 10].map((m) => m * power).find((step) => step >= raw) ?? power * 10;
}

/** An arrow-ended bar from start to end, pointing along its strand. */
function Arrow({ item, x, y, fill }: { item: MapItem; x: (position: number) => number; y: number; fill: string }) {
  const left = x(item.start - 1);
  const right = Math.max(x(item.end), left + 1);
  const head = Math.min(6, (right - left) / 2);
  const top = y;
  const bottom = y + BAR;
  const middle = y + BAR / 2;
  const points =
    item.strand === '+'
      ? `${left},${top} ${right - head},${top} ${right},${middle} ${right - head},${bottom} ${left},${bottom}`
      : item.strand === '-'
        ? `${left + head},${top} ${right},${top} ${right},${bottom} ${left + head},${bottom} ${left},${middle}`
        : `${left},${top} ${right},${top} ${right},${bottom} ${left},${bottom}`;
  return (
    <polygon points={points} fill={fill}>
      <title>{`${item.label}: ${item.detail} (${item.start}–${item.end})`}</title>
    </polygon>
  );
}

/** A linear map: ruler, GenBank features, ORFs, restriction cut sites and motif hits, each in its own track. */
export function SequenceMapChart({ map, svgRef }: { map: SequenceMap; svgRef?: Ref<SVGSVGElement> }) {
  const x = (position: number) => MARGIN + (position / map.length) * INNER;
  const gapBases = (map.length / INNER) * 4;
  const byKind = (kind: MapItem['kind']) => map.items.filter((item) => item.kind === kind);
  const featureRows = packRows(byKind('feature'), gapBases);
  const orfRows = packRows(byKind('orf'), gapBases);
  const sites = byKind('site');
  const motifs = byKind('motif');
  const step = tickStep(map.length);
  const ticks = Array.from({ length: Math.floor(map.length / step) + 1 }, (_, i) => i * step).filter((p) => p <= map.length);

  let y = 30;
  const rulerY = y;
  y += 26;
  const siteY = y;
  if (sites.length > 0) y += 34;
  const featureY = y;
  y += featureRows.length * ROW + (featureRows.length > 0 ? 12 : 0);
  const orfY = y;
  y += orfRows.length * ROW + (orfRows.length > 0 ? 12 : 0);
  const motifY = y;
  if (motifs.length > 0) y += 20;
  const height = y + 10;
  const label = (text: string, at: number) => (
    <text x={MARGIN} y={at - 4} fontSize="11" fill="#525252">{text}</text>
  );

  return (
    <svg ref={svgRef} viewBox={`0 0 ${WIDTH} ${height}`} role="img" aria-label={`Map of ${map.name}, ${map.length.toLocaleString('en')} bases`} className="h-auto w-full">
      <text x={MARGIN} y={16} fontSize="13" fontWeight="600" fill="#171717">{`${map.name} · ${map.length.toLocaleString('en')} bp`}</text>
      <line x1={x(0)} x2={x(map.length)} y1={rulerY} y2={rulerY} stroke="#171717" />
      {ticks.map((position) => (
        <g key={position}>
          <line x1={x(position)} x2={x(position)} y1={rulerY} y2={rulerY + 5} stroke="#171717" />
          <text x={x(position)} y={rulerY + 16} fontSize="10" fill="#525252" textAnchor="middle">{position.toLocaleString('en')}</text>
        </g>
      ))}

      {sites.length > 0 && label('Cut sites', siteY + 2)}
      {sites.map((site, i) => (
        <g key={`site-${i}`}>
          <line x1={x(site.start)} x2={x(site.start)} y1={siteY + 4} y2={siteY + 26} stroke={SITE_STROKE} strokeWidth="1.5">
            <title>{site.detail}</title>
          </line>
          <text x={x(site.start) + 2} y={siteY + 12} fontSize="10" fill={SITE_STROKE}>{site.label}</text>
        </g>
      ))}

      {featureRows.length > 0 && label('Features', featureY)}
      {featureRows.map((row, r) =>
        row.map((item, i) => (
          <Arrow key={`f-${r}-${i}`} item={item} x={x} y={featureY + r * ROW} fill={FEATURE_FILL[item.type] ?? '#bfd0f8'} />
        )),
      )}

      {orfRows.length > 0 && label('Open reading frames', orfY)}
      {orfRows.map((row, r) => row.map((item, i) => <Arrow key={`o-${r}-${i}`} item={item} x={x} y={orfY + r * ROW} fill={ORF_FILL} />))}

      {motifs.length > 0 && label('Motif', motifY)}
      {motifs.map((hit, i) => (
        <rect key={`m-${i}`} x={x(hit.start - 1)} y={motifY} width={Math.max(2, x(hit.end) - x(hit.start - 1))} height={8} fill={MOTIF_FILL}>
          <title>{hit.detail}</title>
        </rect>
      ))}
    </svg>
  );
}
