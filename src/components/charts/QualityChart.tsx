const WIDTH = 640;
const HEIGHT = 260;
const MARGIN = { left: 44, right: 16, top: 12, bottom: 40 };

export function QualityChart({ values, capped }: { values: number[]; capped: boolean }) {
  if (values.length === 0) return null;
  const top = Math.max(42, Math.ceil(Math.max(...values)));
  const innerWidth = WIDTH - MARGIN.left - MARGIN.right;
  const innerHeight = HEIGHT - MARGIN.top - MARGIN.bottom;
  const x = (i: number) => MARGIN.left + (values.length === 1 ? innerWidth / 2 : (i / (values.length - 1)) * innerWidth);
  const y = (value: number) => MARGIN.top + (1 - Math.max(value, 0) / top) * innerHeight;
  const points = values.map((value, i) => `${x(i).toFixed(1)},${y(value).toFixed(1)}`).join(' ');
  const low = Math.min(...values);
  const high = Math.max(...values);
  const ticks = [0, 10, 20, 30, 40].filter((tick) => tick <= top);

  return (
    <figure>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-label={`Mean Phred quality by position in read, from ${low.toFixed(1)} to ${high.toFixed(1)} across ${values.length} positions`}
        className="w-full"
      >
        {ticks.map((tick) => (
          <g key={tick}>
            <line x1={MARGIN.left} x2={WIDTH - MARGIN.right} y1={y(tick)} y2={y(tick)} className="stroke-rule" strokeWidth={1} />
            <text x={MARGIN.left - 8} y={y(tick) + 4} textAnchor="end" className="fill-ink-soft text-[11px]">{tick}</text>
          </g>
        ))}
        {[20, 30].map((threshold) => (
          <g key={threshold}>
            <line x1={MARGIN.left} x2={WIDTH - MARGIN.right} y1={y(threshold)} y2={y(threshold)} className="stroke-ink-soft/60" strokeWidth={1} />
            <text x={WIDTH - MARGIN.right - 4} y={y(threshold) - 4} textAnchor="end" className="fill-ink-soft text-[11px]">{`Q${threshold}`}</text>
          </g>
        ))}
        {values.length === 1 ? (
          <circle cx={x(0)} cy={y(values[0])} r={4} className="fill-accent" />
        ) : (
          <polyline points={points} fill="none" className="stroke-accent" strokeWidth={2} strokeLinejoin="round" />
        )}
        <text x={MARGIN.left} y={HEIGHT - 8} className="fill-ink-soft text-[11px]">1</text>
        <text x={WIDTH - MARGIN.right} y={HEIGHT - 8} textAnchor="end" className="fill-ink-soft text-[11px]">{values.length}</text>
        <text x={MARGIN.left + innerWidth / 2} y={HEIGHT - 8} textAnchor="middle" className="fill-ink-soft text-[11px]">Position in read</text>
      </svg>
      <figcaption className="text-sm text-ink-soft">
        Mean Phred quality by position. The Q20 and Q30 lines mark 1 error in 100 and 1 in 1,000 bases.
        {capped && ' Only the first 2,000 positions are tracked.'}
      </figcaption>
    </figure>
  );
}
