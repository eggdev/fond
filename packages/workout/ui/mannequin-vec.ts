import type { Vec2, Vec3 } from '@repo/workout/types/mannequin-core';

const EPSILON = 1e-9;
const ANTIPARALLEL_DOT = -0.95;

export const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const scale = (a: Vec3, s: number): Vec3 => [a[0] * s, a[1] * s, a[2] * s];
export const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const length = (a: Vec3): number => Math.sqrt(dot(a, a));
export const lerp = (a: number, b: number, w: number): number => a + (b - a) * w;
export const lerpVec = (a: Vec3, b: Vec3, w: number): Vec3 => [
  lerp(a[0], b[0], w),
  lerp(a[1], b[1], w),
  lerp(a[2], b[2], w),
];
export const clamp = (x: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, x));
export const rad = (deg: number): number => (deg * Math.PI) / 180;
export const cloneVec3 = (v: Vec3): Vec3 => [v[0], v[1], v[2]];

export function normalize(a: Vec3): Vec3 | null {
  const n = length(a);
  return n < EPSILON ? null : scale(a, 1 / n);
}

export function smoothstep(lo: number, hi: number, v: number): number {
  const t = clamp((v - lo) / (hi - lo), 0, 1);
  return t * t * (3 - 2 * t);
}

export function perpendicularToward(a: Vec3, hint: Vec3): Vec3 {
  const candidates: ReadonlyArray<Vec3> = [hint, [0, -1, 0], [1, 0, 0], [0, 0, 1]];
  for (const c of candidates) {
    const p = normalize(sub(c, scale(a, dot(c, a))));
    if (p && Math.abs(dot(c, a)) < 0.9) {
      return p;
    }
  }
  return normalize(cross(a, [0, 0, 1])) ?? [1, 0, 0];
}

export function slerpDirection(a: Vec3, b: Vec3, w: number, hint: Vec3): Vec3 {
  const d = clamp(dot(a, b), -1, 1);
  if (d < ANTIPARALLEL_DOT) {
    const via = perpendicularToward(a, hint);
    return w < 0.5 ? slerpDirection(a, via, w * 2, hint) : slerpDirection(via, b, w * 2 - 1, hint);
  }
  const angle = Math.acos(d);
  if (angle < 1e-6) {
    return a;
  }
  const s = Math.sin(angle);
  return add(scale(a, Math.sin((1 - w) * angle) / s), scale(b, Math.sin(w * angle) / s));
}

export function rotateAround(v: Vec3, axis: Vec3, angle: number): Vec3 {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return add(add(scale(v, c), scale(cross(axis, v), s)), scale(axis, dot(axis, v) * (1 - c)));
}

export function solveLimb(
  root: Vec3,
  target: Vec3,
  l1: number,
  l2: number,
  pole: Vec3,
): [Vec3, Vec3] {
  const toTarget = sub(target, root);
  const u = normalize(toTarget) ?? [0, -1, 0];
  const dist = clamp(length(toTarget), Math.abs(l1 - l2) + 1e-4, l1 + l2 - 1e-4);
  const along = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist);
  const out = Math.sqrt(Math.max(0, l1 * l1 - along * along));
  const side = normalize(sub(pole, scale(u, dot(pole, u)))) ?? [1, 0, 0];
  const middle = add(add(root, scale(u, along)), scale(side, out));
  const end = add(middle, scale(normalize(sub(target, middle)) ?? u, l2));
  return [middle, end];
}

export function turnPoint(p: Vec3, degrees: number): Vec3 {
  if (!degrees) {
    return p;
  }
  const a = rad(degrees);
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [p[0] * c + p[2] * s, p[1], -p[0] * s + p[2] * c];
}

export function circlePoints(c: Vec3, n: Vec3, r: number, count = 32): Vec3[] {
  const u = perpendicularToward(n, [0, 1, 0]);
  const v = cross(n, u);
  return globalThis.Array.from({ length: count }, (_, i): Vec3 => {
    const a = (2 * Math.PI * i) / count;
    return add(c, add(scale(u, r * Math.cos(a)), scale(v, r * Math.sin(a))));
  });
}

function makeVec3(x: number, y: number, z: number): Vec3 {
  return [x, y, z];
}

export function blockFaces(
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  z0: number,
  z1: number,
): { normal: Vec3; points: Vec3[] }[] {
  return [
    {
      normal: [0, 1, 0],
      points: [
        makeVec3(x0, y1, z0),
        makeVec3(x1, y1, z0),
        makeVec3(x1, y1, z1),
        makeVec3(x0, y1, z1),
      ],
    },
    {
      normal: [1, 0, 0],
      points: [
        makeVec3(x1, y0, z0),
        makeVec3(x1, y1, z0),
        makeVec3(x1, y1, z1),
        makeVec3(x1, y0, z1),
      ],
    },
    {
      normal: [-1, 0, 0],
      points: [
        makeVec3(x0, y0, z0),
        makeVec3(x0, y1, z0),
        makeVec3(x0, y1, z1),
        makeVec3(x0, y0, z1),
      ],
    },
    {
      normal: [0, 0, 1],
      points: [
        makeVec3(x0, y0, z1),
        makeVec3(x1, y0, z1),
        makeVec3(x1, y1, z1),
        makeVec3(x0, y1, z1),
      ],
    },
    {
      normal: [0, 0, -1],
      points: [
        makeVec3(x0, y0, z0),
        makeVec3(x1, y0, z0),
        makeVec3(x1, y1, z0),
        makeVec3(x0, y1, z0),
      ],
    },
  ];
}

function hullTurn(o: Vec2, a: Vec2, b: Vec2): number {
  return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
}

function hullHalf(list: ReadonlyArray<Vec2>): Vec2[] {
  const out: Vec2[] = [];
  for (const q of list) {
    while (out.length >= 2) {
      const a = out.at(-2);
      const b = out.at(-1);
      if (a === undefined || b === undefined || hullTurn(a, b, q) > 0) {
        break;
      }
      out.pop();
    }
    out.push(q);
  }
  out.pop();
  return out;
}

export function hull2(points: ReadonlyArray<Vec2>): Vec2[] {
  const ps = points.toSorted((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (ps.length < 3) {
    return ps;
  }
  return [...hullHalf(ps), ...hullHalf(ps.toReversed())];
}
