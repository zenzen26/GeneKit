const WIDTH = 640;
const HEIGHT = 260;
const MARGIN = { left: 56, right: 16, top: 12, bottom: 40 };
const MAX_BARS = 40;

const number = new Intl.NumberFormat('en');

interface Bar {
  from: number;
  to: number;
  count: number;
}

function toBars(histogram: [number, number][]): Bar[] {
  if (histogram.length <= MAX_BARS) return histogram.map(([length, count]) => ({ from: length, to: length, count }));
  const min = histogram[0][0];
  const max = histogram[histogram.length - 1][0];
  const width = (max - min + 1) / MAX_BARS;
  const bars: Bar[] = Array.from({ length: MAX_BARS }, (_, i) => ({
    from: Math.round(min + i * width),
    to: Math.round(min + (i + 1) * width) - 1,
    count: 0,
  }));
  for (const [length, count] of histogram) bars[Math.min(MAX_BARS - 1, Math.floor((length - min) / width))].count += count;
  return bars;
}

export function LengthChart({ histogram }: { histogram: [number, number][] }) {
  if (histogram.length === 0) return null;
  const bars = toBars(histogram);
  const top = Math.max(...bars.map((bar) => bar.count));
  const innerWidth = WIDTH - MARGIN.left - MARGIN.right;
  const innerHeight = HEIGHT - MARGIN.top - MARGIN.bottom;
  const slot = innerWidth / bars.length;
  const first = bars[0].from;
  const last = bars[bars.length - 1].to;

  return (
    <figure>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-label={`Read length distribution from ${number.format(first)} to ${number.format(last)}, tallest bar ${number.format(top)} reads`}
        className="w-full"
      >
        <line x1={MARGIN.left} x2={WIDTH - MARGIN.right} y1={MARGIN.top + innerHeight} y2={MARGIN.top + innerHeight} className="stroke-rule" strokeWidth={1} />
        <text x={MARGIN.left - 8} y={MARGIN.top + 10} textAnchor="end" className="fill-ink-soft text-[11px]">{number.format(top)}</text>
        <text x={MARGIN.left - 8} y={MARGIN.top + innerHeight} textAnchor="end" className="fill-ink-soft text-[11px]">0</text>
        {bars.map((bar, i) => {
          const height = (bar.count / top) * innerHeight;
          return (
            <rect key={bar.from} x={MARGIN.left + i * slot + 1} y={MARGIN.top + innerHeight - height} width={Math.max(slot - 2, 1)} height={height} className="fill-accent">
              <title>{`${number.format(bar.from)}${bar.to > bar.from ? `–${number.format(bar.to)}` : ''}: ${number.format(bar.count)} reads`}</title>
            </rect>
          );
        })}
        <text x={MARGIN.left} y={HEIGHT - 8} className="fill-ink-soft text-[11px]">{number.format(first)}</text>
        <text x={WIDTH - MARGIN.right} y={HEIGHT - 8} textAnchor="end" className="fill-ink-soft text-[11px]">{number.format(last)}</text>
        <text x={MARGIN.left + innerWidth / 2} y={HEIGHT - 8} textAnchor="middle" className="fill-ink-soft text-[11px]">Length</text>
      </svg>
      <figcaption className="text-sm text-ink-soft">Distribution of lengths. Hover a bar for its range and count.</figcaption>
    </figure>
  );
}
