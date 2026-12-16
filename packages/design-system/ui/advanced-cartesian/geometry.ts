import { area as d3Area, line as d3Line, curveMonotoneX, curveNatural } from 'd3-shape';

export type Point = { readonly x: number; readonly y: number };

/** The curve of a series kind: a natural spline for lines and a monotone one for areas, as in the source. */
const curveOf = (kind: 'line' | 'area') => (kind === 'line' ? curveNatural : curveMonotoneX);

/** The stroke of a series through its points. */
export function seriesLinePath(kind: 'line' | 'area', points: ReadonlyArray<Point>) {
  return (
    d3Line<Point>()
      .x((point) => point.x)
      .y((point) => point.y)
      .curve(curveOf(kind))(points) ?? ''
  );
}

/** The fill of an area series, closed down to `baseline`. */
export function seriesAreaPath(points: ReadonlyArray<Point>, baseline: number) {
  return (
    d3Area<Point>()
      .x((point) => point.x)
      .y0(baseline)
      .y1((point) => point.y)
      .curve(curveMonotoneX)(points) ?? ''
  );
}

/** The curve's commands, one per interval: `segments[i]` runs from point `i` to point `i + 1`. */
export function seriesSegments(kind: 'line' | 'area', points: ReadonlyArray<Point>) {
  const [, ...segments] = seriesLinePath(kind, points).split(/(?=[CL])/u);
  return segments;
}

/** The part of a series from point `from` to point `to`, drawn with the series' own curve. */
export function seriesSpanPath(
  points: ReadonlyArray<Point>,
  segments: ReadonlyArray<string>,
  from: number,
  to: number,
) {
  const start = points[from];
  if (!start || to <= from) {
    return '';
  }
  return `M${start.x},${start.y}${segments.slice(from, to).join('')}`;
}
