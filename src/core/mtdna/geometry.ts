import { RCRS_LENGTH } from './reference.generated';

export interface Point {
  x: number;
  y: number;
}

/** Angle in radians for a 1-based position. Position 1 is at the top and positions run clockwise. */
export const angleOf = (position: number): number => ((position - 1) / RCRS_LENGTH) * 2 * Math.PI - Math.PI / 2;

export const polar = (centre: Point, radius: number, angle: number): Point => ({
  x: centre.x + radius * Math.cos(angle),
  y: centre.y + radius * Math.sin(angle),
});

const fixed = (value: number) => Number(value.toFixed(2));

/** SVG path for a ring segment covering positions start..end (inclusive) between two radii. */
export function ringSegment(centre: Point, inner: number, outer: number, start: number, end: number): string {
  const a0 = angleOf(start);
  const a1 = angleOf(end + 1);
  const large = a1 - a0 > Math.PI ? 1 : 0;
  const p = (radius: number, angle: number) => {
    const point = polar(centre, radius, angle);
    return `${fixed(point.x)} ${fixed(point.y)}`;
  };
  return `M ${p(outer, a0)} A ${outer} ${outer} 0 ${large} 1 ${p(outer, a1)} L ${p(inner, a1)} A ${inner} ${inner} 0 ${large} 0 ${p(inner, a0)} Z`;
}
