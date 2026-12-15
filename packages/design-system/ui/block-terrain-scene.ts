import * as BlockActivityTerrainData from '@repo/design-system/ui/block-activity-terrain-data';
import type { OpenHours } from '@repo/design-system/ui/block-activity-terrain-data';
import { converter, parse } from 'culori';

/**
 * The 3D scene of the activity terrain, with no host in it: a pinhole camera,
 * one box per open hour and the polygons they project to. The web draws the
 * polygons on a canvas and native as SVG paths, so both show the same picture.
 */

export const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** What the camera eases: a turn about the vertical axis, a tilt, a zoom and a pan in world units. */
export type View = {
  readonly yaw: number;
  readonly pitch: number;
  readonly zoom: number;
  readonly x: number;
  readonly y: number;
};
type Vec3 = readonly [number, number, number];
export type RGB = readonly [number, number, number];
export type Poly = ReadonlyArray<readonly [number, number]>;

/** World x of an hour (the axis runs 0 to 23, centered) and z of a day (Monday at the back). */
export const worldX = (hour: number) => hour - 11.5;
export const worldZ = (day: number) => day - 3;

export const HEAT_VIEW: View = { yaw: 0, pitch: Math.PI / 2, zoom: 1, x: 0, y: 0 };
export const TERRAIN_VIEW: View = { yaw: 0.74, pitch: 0.52, zoom: 1, x: 0, y: 0 };
export const FLY_ZOOM = 3.4;
export const ZOOM_RANGE = [0.5, 7] as const;
export const PITCH_RANGE = [0.12, Math.PI / 2] as const;

const HEIGHT = 6.6;
const SIZE = 0.72;
const DIST = 60;

// Color ------------------------------------------------------------------------

const toRgb = converter('rgb');
/** Any CSS color the host resolved, as 0–255 channels; black when it does not parse. */
const rgbOf = (value: string): RGB => {
  const parsed = parse(value);
  const c = parsed === undefined ? undefined : toRgb(parsed);
  return c === undefined ? [0, 0, 0] : [c.r * 255, c.g * 255, c.b * 255];
};
const mixRgb = (a: RGB, b: RGB, t: number): RGB => [
  lerp(a[0], b[0], t),
  lerp(a[1], b[1], t),
  lerp(a[2], b[2], t),
];
const shade = (c: RGB, f: number): RGB => [
  clamp(c[0] * f, 0, 255),
  clamp(c[1] * f, 0, 255),
  clamp(c[2] * f, 0, 255),
];

/** The color `t` of the way along the stops, fewer to more. */
function ramp(stops: ReadonlyArray<RGB>, t: number): RGB {
  if (stops.length < 2) {
    return stops[0] ?? [0, 0, 0];
  }
  const x = clamp(t, 0, 1) * (stops.length - 1);
  const i = Math.min(stops.length - 2, Math.floor(x));
  return mixRgb(stops[i] ?? [0, 0, 0], stops[i + 1] ?? [0, 0, 0], x - i);
}

export const rgba = (c: RGB) =>
  `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},1)`;
export const rgbHex = (c: RGB) =>
  `#${c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;

// Projection --------------------------------------------------------------------

function rotate(x: number, y: number, z: number, yaw: number, pitch: number): Vec3 {
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  const x1 = x * cy + z * sy;
  const z1 = -x * sy + z * cy;
  return [x1, y * cp - z1 * sp, y * sp + z1 * cp];
}

/** A pinhole camera: `dist` units in front of the origin, `unit` pixels to a world unit at zoom 1. */
function makeProjector(view: View, cx: number, cy: number, unit: number) {
  const scale = unit * view.zoom;
  return (x: number, y: number, z: number) => {
    const [rx, ry, rz] = rotate(x - view.x, y, z - view.y, view.yaw, view.pitch);
    const k = DIST / Math.max(0.2, DIST - rz);
    return { sx: cx + rx * scale * k, sy: cy - ry * scale * k, depth: rz };
  };
}

/** Point in polygon by ray casting. */
function inPolygon(x: number, y: number, pts: Poly): boolean {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi = 0, yi = 0] = pts[i] ?? [];
    const [xj = 0, yj = 0] = pts[j] ?? [];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

// Cells and faces ---------------------------------------------------------------

type Cell = {
  readonly day: number;
  readonly hour: number;
  readonly n: number;
  readonly color: RGB;
};

function cellsOf(input: SceneInput, stops: ReadonlyArray<RGB>): ReadonlyArray<Cell> {
  const out: Cell[] = [];
  for (const [day, row] of input.counts.entries()) {
    for (const [hour, value] of row.entries()) {
      if (BlockActivityTerrainData.isOpenAt(input.open, day, hour)) {
        const n = value / input.max;
        out.push({ day, hour, n, color: ramp(stops, n ** 0.8) });
      }
    }
  }
  return out;
}

const LIGHT: Vec3 = (() => {
  const l = Math.hypot(-0.5, 0.75, 0.45);
  return [-0.5 / l, 0.75 / l, 0.45 / l];
})();
const lighting = (n: Vec3) => Math.max(0, n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]);

/** Faces of a column: the outward normal, and the four corners as (x side, y level, z side) picks. */
const FACES: ReadonlyArray<{
  readonly n: Vec3;
  readonly pts: ReadonlyArray<readonly [number, number, number]>;
}> = [
  {
    n: [0, 1, 0],
    pts: [
      [0, 1, 0],
      [1, 1, 0],
      [1, 1, 1],
      [0, 1, 1],
    ],
  },
  {
    n: [1, 0, 0],
    pts: [
      [1, 0, 0],
      [1, 0, 1],
      [1, 1, 1],
      [1, 1, 0],
    ],
  },
  {
    n: [-1, 0, 0],
    pts: [
      [0, 0, 0],
      [0, 0, 1],
      [0, 1, 1],
      [0, 1, 0],
    ],
  },
  {
    n: [0, 0, 1],
    pts: [
      [0, 0, 1],
      [1, 0, 1],
      [1, 1, 1],
      [0, 1, 1],
    ],
  },
  {
    n: [0, 0, -1],
    pts: [
      [0, 0, 0],
      [1, 0, 0],
      [1, 1, 0],
      [0, 1, 0],
    ],
  },
];

export const cellKey = (day: number, hour: number) => `${day},${hour}`;
export function parseCell(cell: string): { readonly day: number; readonly hour: number } | null {
  if (cell === '') {
    return null;
  }
  const [day, hour] = cell.split(',').map(Number);
  return day === undefined || hour === undefined ? null : { day, hour };
}

// The scene ---------------------------------------------------------------------

/** The colors and axis words of a drawn scene; hit testing needs none of them. */
export type ScenePaint = {
  /** CSS colors of the scale, fewer to more. */
  readonly stops: ReadonlyArray<string>;
  /** What the other columns dim toward when the view is flown in: the surface. */
  readonly dimTo: string;
  /** Short day names, Monday first. */
  readonly days: ReadonlyArray<string>;
  /** The axis name of an hour. */
  readonly hour: (hour: number) => string;
};

export type SceneInput = {
  /** Counts by day, Monday first, and hour. */
  readonly counts: ReadonlyArray<ReadonlyArray<number>>;
  /** The largest count, the height of the tallest column. */
  readonly max: number;
  readonly open: OpenHours;
  readonly paint?: ScenePaint | undefined;
  readonly view: View;
  /** 0 for the terrain, 1 for the heatmap, between while it flattens. */
  readonly flat: number;
  readonly width: number;
  readonly height: number;
  /** The highlighted hour as `day,hour`; empty for none. */
  readonly cell: string;
  /** Flown in on the terrain: the other columns dim. */
  readonly dim: boolean;
};

type SceneFace = { readonly key: string; readonly poly: Poly; readonly color: RGB };
export type Hit = {
  readonly day: number;
  readonly hour: number;
  readonly polys: ReadonlyArray<Poly>;
};
type SceneLabel = {
  readonly text: string;
  readonly x: number;
  readonly y: number;
  readonly anchor: 'end' | 'middle';
};
export type Scene = {
  readonly faces: ReadonlyArray<SceneFace>;
  readonly outlines: ReadonlyArray<{ readonly poly: Poly; readonly bold: boolean }>;
  readonly hits: ReadonlyArray<Hit>;
  readonly labels: ReadonlyArray<SceneLabel>;
};

/** The axis labels at the foot of the grid: the days and a few hours. */
function axisLabels(
  project: ReturnType<typeof makeProjector>,
  paint: ScenePaint | undefined,
): ReadonlyArray<SceneLabel> {
  if (paint === undefined) {
    return [];
  }
  const labels: SceneLabel[] = [];
  for (const [day, text] of paint.days.entries()) {
    const p = project(worldX(-1.4), 0, worldZ(day));
    labels.push({ text, x: p.sx, y: p.sy, anchor: 'end' });
  }
  for (const hour of [0, 6, 12, 18, 23]) {
    const p = project(worldX(hour), 0, worldZ(6) + 1.9);
    labels.push({ text: paint.hour(hour), x: p.sx, y: p.sy, anchor: 'middle' });
  }
  return labels;
}

export function terrainScene(input: SceneInput): Scene {
  const { view, flat, width, height, cell, dim, paint } = input;
  const dimTo = rgbOf(paint?.dimTo ?? '#000');
  const unit = Math.min(width / 29, height / 13.5);
  const project = makeProjector(view, width / 2, height / 2 + 4, unit);
  const normals = FACES.map((f) => rotate(f.n[0], f.n[1], f.n[2], view.yaw, view.pitch));
  const sel = parseCell(cell);

  // Far columns first.
  const order = cellsOf(input, (paint?.stops ?? []).map(rgbOf))
    .map((c) => ({ c, z: project(worldX(c.hour), 0, worldZ(c.day)).depth }))
    .toSorted((a, b) => a.z - b.z);

  const faces: SceneFace[] = [];
  const outlines: { poly: Poly; bold: boolean }[] = [];
  const hits: Hit[] = [];
  for (const { c } of order) {
    const top = (0.06 + HEIGHT * c.n) * (1 - flat);
    const x0 = worldX(c.hour) - SIZE / 2;
    const z0 = worldZ(c.day) - SIZE / 2;
    const isSel = sel !== null && sel.day === c.day && sel.hour === c.hour;
    const key = cellKey(c.day, c.hour);
    const polys: Poly[] = [];
    const base = dim && !isSel ? mixRgb(c.color, dimTo, 0.74) : c.color;
    for (const [fi, face] of FACES.entries()) {
      const n = normals[fi] ?? face.n;
      if ((fi > 0 && top < 0.03) || n[2] <= 0.001) {
        continue;
      }
      const poly: Poly = face.pts.map(([px, py, pz]) => {
        const p = project(x0 + px * SIZE, py * top, z0 + pz * SIZE);
        return [p.sx, p.sy] as const;
      });
      polys.push(poly);
      const lit = fi === 0 ? 0.9 + 0.1 * lighting(n) : 0.55 + 0.42 * lighting(n);
      faces.push({ key: `${key},${fi}`, poly, color: shade(base, lit) });
      if (fi === 0 && isSel) {
        outlines.push({ poly, bold: isSel });
      }
    }
    hits.push({ day: c.day, hour: c.hour, polys });
  }

  return { faces, outlines, hits, labels: axisLabels(project, paint) };
}

/** The column under a point: the nearest one wins, as it is drawn last. */
export function pickCell(hits: ReadonlyArray<Hit>, x: number, y: number): Hit | null {
  for (let i = hits.length - 1; i >= 0; i--) {
    const hit = hits[i];
    if (hit?.polys.some((poly) => inPolygon(x, y, poly))) {
      return hit;
    }
  }
  return null;
}
