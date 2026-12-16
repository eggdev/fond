import type { Pose, Vec2 } from '@repo/workout/types/mannequin-core';
import type {
  DrawPropItem,
  MannequinDrawOp,
  MannequinPalette,
} from '@repo/workout/types/mannequin-render';
import * as FigureGeometry from '@repo/workout/ui/mannequin-figure-geometry';
import * as Skeleton from '@repo/workout/ui/mannequin-skeleton';
import * as Vec from '@repo/workout/ui/mannequin-vec';

const FLOOR_LINES_ACROSS: ReadonlyArray<number> = [0, 0.25, 0.5, 0.75, 1];
const FLOOR_LINES_ALONG: ReadonlyArray<number> = [0, 0.5, 1];
const FLOOR_LINE_M = 0.006;
const SHADOW_MARGIN_M = 0.16;
const SHADOW_FADE_HEIGHT_M = 0.9;
const PIECE_OVERLAP_PX = 1;
const SEE_THROUGH_ALPHA = 0.18;

export function emitFloorOps(
  ops: MannequinDrawOp[],
  mat: readonly [Vec2, Vec2, Vec2, Vec2],
  toPx: (q: Vec2) => Vec2,
  scale: number,
  palette: MannequinPalette,
): void {
  const [c0, c1, , c3] = mat;
  const point = (u: number, v: number): Vec2 => [
    c0[0] + (c1[0] - c0[0]) * u + (c3[0] - c0[0]) * v,
    c0[1] + (c1[1] - c0[1]) * u + (c3[1] - c0[1]) * v,
  ];
  const segments: [Vec2, Vec2][] = [];
  for (const u of FLOOR_LINES_ACROSS) {
    segments.push([toPx(point(u, 0)), toPx(point(u, 1))]);
  }
  for (const v of FLOOR_LINES_ALONG) {
    segments.push([toPx(point(0, v)), toPx(point(1, v))]);
  }
  ops.push({
    kind: 'floorLines',
    segments,
    stroke: palette.floor,
    strokeWidth: Math.max(FLOOR_LINE_M * scale, 1),
  });
}

export function emitShadowOp(
  ops: MannequinDrawOp[],
  pose: Pose,
  yaw: number,
  pitch: number,
  toPx: (q: Vec2) => Vec2,
  palette: MannequinPalette,
): void {
  const joints = Skeleton.JOINTS.map((j) => pose[j]);
  const xs = joints.map((q) => q[0]);
  const zs = joints.map((q) => q[2]);
  const lowest = Math.min(...joints.map((q) => q[1]));
  const strength = Vec.clamp(1 - lowest / SHADOW_FADE_HEIGHT_M, 0, 1);
  if (strength <= 0) {
    return;
  }

  const floorPx = (x: number, z: number): Vec2 => {
    const p = Skeleton.projectPoint([x, 0, z], yaw, pitch);
    return toPx([p[0], p[1]]);
  };
  const o = floorPx(0, 0);
  const ex = floorPx(1, 0);
  const ez = floorPx(0, 1);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const cz = (Math.min(...zs) + Math.max(...zs)) / 2;
  const rx = (Math.max(...xs) - Math.min(...xs)) / 2 + SHADOW_MARGIN_M;
  const rz = (Math.max(...zs) - Math.min(...zs)) / 2 + SHADOW_MARGIN_M;

  const ux = ex[0] - o[0];
  const uy = ex[1] - o[1];
  const vx = ez[0] - o[0];
  const vy = ez[1] - o[1];
  ops.push({
    kind: 'shadow',
    matrix: [
      ux * rx,
      uy * rx,
      vx * rz,
      vy * rz,
      o[0] + ux * cx + vx * cz,
      o[1] + uy * cx + vy * cz,
    ],
    color: palette.shadow,
    opacity: strength,
  });
}

export function emitPropOps(
  ops: MannequinDrawOp[],
  item: DrawPropItem,
  toPx: (q: Vec2) => Vec2,
  scale: number,
  o: number,
  palette: MannequinPalette,
): void {
  const colour = palette[FigureGeometry.toneOf(item)];
  const width = item.width * scale;

  if (item.shape === 'line' && item.caps) {
    const a = toPx(item.from);
    const b = toPx(item.to);
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const d: Vec2 = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
    const [roundA, roundB] = item.caps;
    const stretch = (p: Vec2, dir: 1 | -1, by: number): Vec2 => [
      p[0] + dir * d[0] * by,
      p[1] + dir * d[1] * by,
    ];
    const emitStroke = (from: Vec2, to: Vec2, w: number, style: string): void => {
      ops.push({ kind: 'line', from, to, stroke: style, strokeWidth: w, lineCap: 'butt' });
      if (roundA) {
        ops.push({ kind: 'circle', center: a, radius: w / 2, fill: style });
      }
      if (roundB) {
        ops.push({ kind: 'circle', center: b, radius: w / 2, fill: style });
      }
    };
    emitStroke(a, b, width + 2 * o, palette.outline);
    emitStroke(
      roundA ? a : stretch(a, -1, PIECE_OVERLAP_PX),
      roundB ? b : stretch(b, 1, PIECE_OVERLAP_PX),
      width,
      colour,
    );
    return;
  }

  if (item.shape === 'line') {
    const from = toPx(item.from);
    const to = toPx(item.to);
    ops.push(
      {
        kind: 'line',
        from,
        to,
        stroke: palette.outline,
        strokeWidth: width + 2 * o,
        lineCap: 'round',
      },
      { kind: 'line', from, to, stroke: colour, strokeWidth: width, lineCap: 'round' },
    );
    return;
  }

  const pts = item.points.map(toPx);
  const closed = !item.open;
  if (item.seeThrough) {
    ops.push({
      kind: 'polygon',
      points: pts,
      closed,
      fill: colour,
      fillOpacity: SEE_THROUGH_ALPHA,
      stroke: colour,
      strokeWidth: Math.max(o, 1),
      lineJoin: 'round',
      lineCap: 'round',
      strokeOpacity: 1,
    });
    return;
  }

  const disc = !item.open && (item.fill || FigureGeometry.toneOf(item) === 'held');
  const rim = item.fill ? 0 : width;
  ops.push({
    kind: 'polygon',
    points: pts,
    closed,
    stroke: palette.outline,
    strokeWidth: rim + 2 * o,
    lineJoin: 'round',
    lineCap: 'round',
  });
  if (disc || rim > 0) {
    ops.push({
      kind: 'polygon',
      points: pts,
      closed,
      fill: disc ? colour : undefined,
      stroke: rim > 0 ? colour : undefined,
      strokeWidth: rim > 0 ? rim : undefined,
      lineJoin: 'round',
      lineCap: 'round',
    });
  }
}
