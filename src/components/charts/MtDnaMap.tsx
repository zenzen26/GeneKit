import { MT_FEATURES, RCRS_LENGTH } from '../../core/mtdna/annotate';
import { angleOf, polar, ringSegment } from '../../core/mtdna/geometry';
import type { ComparisonStatus } from '../../core/mtdna/compare';
import type { FractionBand } from '../../core/mtdna/summary';
import type { MtFeatureKind } from '../../core/mtdna/types';

const SIZE = 860;
const CENTRE = { x: SIZE / 2, y: SIZE / 2 };
const RING = { forward: [290, 312], reverse: [264, 286] } as const;
const STEM_START = 316;
const STEM_MAX = 90;
const TICK_STEP = 2000;

const FEATURE_FILL: Record<MtFeatureKind, string> = {
  protein: '#404040',
  rRNA: '#737373',
  tRNA: '#a3a3a3',
  control: '#bfd0f8',
};

export const BAND_COLOUR: Record<FractionBand, string> = {
  homoplasmic: '#737373',
  heteroplasmic: '#1d4ed8',
  'low-level': '#b42318',
  unknown: '#a3a3a3',
};

export const BAND_LABEL: Record<FractionBand, string> = {
  homoplasmic: 'Homoplasmic (95% or more)',
  heteroplasmic: 'Heteroplasmic (10% to 95%)',
  'low-level': 'Low level (under 10%)',
  unknown: 'Fraction not given',
};

export const STATUS_COLOUR: Record<ComparisonStatus, string> = {
  shared: '#a3a3a3',
  changed: '#1d4ed8',
  'only-first': '#171717',
  'only-second': '#b42318',
};

const labelled =MT_FEATURES.filter((feature) => feature.kind === 'protein' || feature.kind === 'rRNA');
const middle = (feature: (typeof MT_FEATURES)[number]) => {
  const [start, end] = feature.ranges[0];
  return (start + end) / 2;
};

function GeneLabel({ name, position }: { name: string; position: number }) {
  const angle = angleOf(position);
  const degrees = (angle * 180) / Math.PI;
  const flip = Math.cos(angle) < 0;
  const anchor = polar(CENTRE, 256, angle);
  return (
    <text
      transform={`translate(${anchor.x.toFixed(1)} ${anchor.y.toFixed(1)}) rotate(${flip ? degrees + 180 : degrees})`}
      textAnchor={flip ? 'start' : 'end'}
      dominantBaseline="central"
      fontSize="11"
      fill="#171717"
    >
      {name.replace('MT-', '')}
    </text>
  );
}

/** One head on a stem: where one sample's allele fraction sits. Hollow heads mark the second sample, or a missing fraction. */
export interface MapHead {
  fraction: number | null;
  hollow: boolean;
}

export interface MapMark {
  key: string;
  position: number;
  colour: string;
  title: string;
  heads: MapHead[];
}

interface MtDnaMapProps {
  marks: readonly MapMark[];
  selectedKey: string | null;
  onSelect(key: string | null): void;
  title: string;
}

const radiusFor = (fraction: number | null) => STEM_START + 8 + (fraction === null ? 0 : Math.min(Math.max(fraction, 0), 1) * STEM_MAX);

export function MtDnaMap({ marks, selectedKey, onSelect, title }: MtDnaMapProps) {
  const ticks = Array.from({ length: Math.floor(RCRS_LENGTH / TICK_STEP) }, (_, i) => (i + 1) * TICK_STEP);

  return (
    <svg viewBox={`0 0 ${SIZE} ${SIZE}`} role="img" aria-label={title} className="mx-auto h-auto w-full max-w-3xl select-none">
      <circle cx={CENTRE.x} cy={CENTRE.y} r={RING.reverse[0] - 4} fill="#ffffff" stroke="#e5e5e5" />

      {MT_FEATURES.map((feature) => {
        const [inner, outer] = feature.strand === '+' ? RING.forward : RING.reverse;
        return feature.ranges.map(([start, end]) => (
          <path key={`${feature.name}-${start}`} d={ringSegment(CENTRE, inner, outer, start, end)} fill={FEATURE_FILL[feature.kind]} stroke="#ffffff" strokeWidth="0.75">
            <title>{`${feature.name}: ${feature.product}, ${start}–${end}`}</title>
          </path>
        ));
      })}

      {ticks.map((position) => {
        const angle = angleOf(position);
        const from = polar(CENTRE, RING.reverse[0] - 4, angle);
        const to = polar(CENTRE, RING.reverse[0] - 12, angle);
        const label = polar(CENTRE, RING.reverse[0] - 22, angle);
        return (
          <g key={position}>
            <line x1={from.x} y1={from.y} x2={to.x} y2={to.y} stroke="#737373" />
            <text x={label.x} y={label.y} textAnchor="middle" dominantBaseline="central" fontSize="10" fill="#525252">
              {position / 1000}k
            </text>
          </g>
        );
      })}

      {labelled.map((feature) => (
        <GeneLabel key={feature.name} name={feature.name} position={middle(feature)} />
      ))}

      {marks.map((mark) => {
        const angle = angleOf(mark.position);
        const isSelected = selectedKey === mark.key;
        const stroke = isSelected ? '#171717' : mark.colour;
        const base = polar(CENTRE, STEM_START, angle);
        const head = polar(CENTRE, Math.max(...mark.heads.map((h) => radiusFor(h.fraction))), angle);
        return (
          <g key={mark.key} onClick={() => onSelect(isSelected ? null : mark.key)} className="cursor-pointer">
            <title>{mark.title}</title>
            <line x1={base.x} y1={base.y} x2={head.x} y2={head.y} stroke={stroke} strokeWidth={isSelected ? 2 : 1} />
            {mark.heads.map((h, i) => {
              const at = polar(CENTRE, radiusFor(h.fraction), angle);
              return <circle key={i} cx={at.x} cy={at.y} r={isSelected ? 6 : 4} fill={h.hollow ? '#ffffff' : mark.colour} stroke={stroke} strokeWidth="1.5" />;
            })}
          </g>
        );
      })}

      <text x={CENTRE.x} y={CENTRE.y - 12} textAnchor="middle" fontSize="20" fontWeight="600" fill="#171717">mtDNA</text>
      <text x={CENTRE.x} y={CENTRE.y + 12} textAnchor="middle" fontSize="13" fill="#525252">{RCRS_LENGTH.toLocaleString('en')} bp</text>
    </svg>
  );
}
