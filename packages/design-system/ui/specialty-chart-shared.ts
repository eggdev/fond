import { wcagContrast } from 'culori';

/** Shared math and tooltip placement of the specialty charts: radar, ring, sankey, sunburst and choropleth. */

/** The dark Linear chart palette. Every color keeps 3:1 against the page for graphics. */
export const specialtyPalette = [
  '#5e6ad2',
  '#26b5ce',
  '#f2994a',
  '#4cb782',
  '#eb5757',
  '#bb87fc',
] as const;

export const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, Number.isFinite(value) ? value : min));
/** Rounds a coordinate so paths stay short and stable across hosts. */
export const round = (value: number) => Math.round(value * 100) / 100;
export const formatCount = (value: number) => new Intl.NumberFormat('en-US').format(value);

export type Point = { readonly x: number; readonly y: number };
export type Size = { readonly width: number; readonly height: number };

/** A point on a circle; angle zero is 12 o'clock and positive is clockwise, as in d3. */
export function polar(cx: number, cy: number, radius: number, angle: number): Point {
  return { x: round(cx + Math.sin(angle) * radius), y: round(cy - Math.cos(angle) * radius) };
}

/** `M x,y L x,y ... Z` for a closed ring of points. Fabric reads only absolute M, L and Z. */
export function polygonPath(points: ReadonlyArray<Point>) {
  return points.length === 0
    ? ''
    : `M${points.map(({ x, y }) => `${round(x)},${round(y)}`).join(' L')} Z`;
}

/** The area a ring of points encloses, whichever way it winds. */
export function polygonArea(points: ReadonlyArray<Point>) {
  let twice = 0;
  for (const [index, point] of points.entries()) {
    const next = points[(index + 1) % points.length] ?? point;
    twice += point.x * next.y - next.x * point.y;
  }
  return Math.abs(twice) / 2;
}

/** Whether a point lies inside a ring of points (even-odd rule). */
export function insidePolygon(points: ReadonlyArray<Point>, x: number, y: number) {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i, i += 1) {
    const a = points[i];
    const b = points[j];
    if (a && b && a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) {
      inside = !inside;
    }
  }
  return inside;
}

/** The shortest distance from a point to the closed outline of a ring. */
export function outlineDistance(points: ReadonlyArray<Point>, x: number, y: number) {
  let best = Number.POSITIVE_INFINITY;
  for (let i = 0; i < points.length; i += 1) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    if (!a || !b) {
      continue;
    }
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const span = dx * dx + dy * dy;
    const t = span === 0 ? 0 : clamp(((x - a.x) * dx + (y - a.y) * dy) / span, 0, 1);
    best = Math.min(best, Math.hypot(x - (a.x + t * dx), y - (a.y + t * dy)));
  }
  return best;
}

/** The text color with the better WCAG contrast on a fill, so a label stays at least AA where the fill allows. */
export function readableOn(fill: string) {
  const light = '#ffffff';
  const dark = '#08090a';
  return wcagContrast(fill, light) >= wcagContrast(fill, dark) ? light : dark;
}

type TipRow = { readonly label: string; readonly value: string; readonly color?: string };
export type SpecialtyTip = {
  readonly title?: string;
  readonly rows: ReadonlyArray<TipRow>;
};
export type PlacedTip = SpecialtyTip & Point & Size;

const glyph = 6.6;
/** The size a tooltip card takes: type is 12px, so each glyph averages about 6.6px. */
function tipSize(tip: SpecialtyTip): Size {
  let rowWidth = 0;
  for (const row of tip.rows) {
    rowWidth = Math.max(rowWidth, (row.label.length + row.value.length) * glyph + 44);
  }
  const title = (tip.title?.length ?? 0) * glyph + 24;
  return {
    width: Math.ceil(Math.max(96, rowWidth, title)),
    height: (tip.title === undefined ? 0 : 22) + tip.rows.length * 20 + 18,
  };
}

/** Puts a tooltip beside an anchor, flipping and clamping it so it stays inside the chart box. */
export function placeTip(tip: SpecialtyTip, anchor: Point, box: Size): PlacedTip {
  const size = tipSize(tip);
  const gap = 12;
  const right = anchor.x + gap + size.width <= box.width;
  const x = right ? anchor.x + gap : anchor.x - gap - size.width;
  return {
    ...tip,
    ...size,
    x: round(clamp(x, 0, Math.max(0, box.width - size.width))),
    y: round(clamp(anchor.y - size.height / 2, 0, Math.max(0, box.height - size.height))),
  };
}

/**
 * The index an arrow key moves to over `count` items. `false` means the key is not a step.
 * Escape and Home/End clear or jump, so a keyboard user can leave and reach the ends.
 */
export function stepIndex(current: number | null, key: string, count: number) {
  if (count <= 0) {
    return false;
  }
  const at = current ?? -1;
  const back = current === null ? count - 1 : (at - 1 + count) % count;
  const steps: globalThis.Record<string, number | null> = {
    ArrowRight: (at + 1) % count,
    ArrowDown: (at + 1) % count,
    ArrowLeft: back,
    ArrowUp: back,
    Home: 0,
    End: count - 1,
    Escape: null,
  };
  return Object.hasOwn(steps, key) ? (steps[key] ?? null) : false;
}
