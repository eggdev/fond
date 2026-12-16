import type { SignaturePadPoint } from '@repo/design-system/ui/ix-signature-pad-options';

const CORNER_COS = -0.17;

export const round2 = (value: number) => Math.round(value * 100) / 100;
const pair = (x: number, y: number) => `${round2(x)} ${round2(y)}`;

function circlePath(x: number, y: number, r: number) {
  const radius = round2(Math.max(r, 0.25));
  return `M${pair(x - radius, y)}a${radius} ${radius} 0 1 0 ${round2(radius * 2)} 0a${radius} ${radius} 0 1 0 ${round2(-radius * 2)} 0Z`;
}

export function outlinePath(points: ReadonlyArray<SignaturePadPoint>, from: number, to: number) {
  const start = points[from];
  if (!start) {
    return '';
  }
  const [startX, startY, startSize] = start;
  if (from === to) {
    return circlePath(startX, startY, startSize / 2);
  }
  const left: (readonly [number, number])[] = [];
  const right: (readonly [number, number])[] = [];
  let nx = 0;
  let ny = 1;
  for (let i = from; i <= to; i += 1) {
    const a = points[Math.max(i - 1, from)];
    const b = points[Math.min(i + 1, to)];
    const cur = points[i];
    if (!a || !b || !cur) {
      continue;
    }
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (length > 1e-6) {
      nx = -(b[1] - a[1]) / length;
      ny = (b[0] - a[0]) / length;
    }
    const r = cur[2] / 2;
    left.push([cur[0] + nx * r, cur[1] + ny * r]);
    right.push([cur[0] - nx * r, cur[1] - ny * r]);
  }
  const last = left.length - 1;
  const firstLeft = left[0];
  const lastLeft = left[last];
  const firstRight = right[0];
  const lastRight = right[last];
  const endPoint = points[to];
  if (!firstLeft || !lastLeft || !firstRight || !lastRight || !endPoint) {
    return '';
  }
  const endRadius = round2(endPoint[2] / 2);
  const startRadius = round2(startSize / 2);
  let d = `M${pair(firstLeft[0], firstLeft[1])}`;
  for (let i = 1; i < last; i += 1) {
    const cur = left[i];
    const next = left[i + 1];
    if (cur && next) {
      d += `Q${pair(cur[0], cur[1])} ${pair((cur[0] + next[0]) / 2, (cur[1] + next[1]) / 2)}`;
    }
  }
  d += `L${pair(lastLeft[0], lastLeft[1])}A${endRadius} ${endRadius} 0 0 0 ${pair(lastRight[0], lastRight[1])}`;
  for (let i = last - 1; i > 0; i -= 1) {
    const cur = right[i];
    const prev = right[i - 1];
    if (cur && prev) {
      d += `Q${pair(cur[0], cur[1])} ${pair((cur[0] + prev[0]) / 2, (cur[1] + prev[1]) / 2)}`;
    }
  }
  return `${d}L${pair(firstRight[0], firstRight[1])}A${startRadius} ${startRadius} 0 0 0 ${pair(firstLeft[0], firstLeft[1])}Z`;
}

export function isCorner(a: SignaturePadPoint, b: SignaturePadPoint, c: SignaturePadPoint) {
  const ux = b[0] - a[0];
  const uy = b[1] - a[1];
  const vx = c[0] - b[0];
  const vy = c[1] - b[1];
  const lengths = Math.hypot(ux, uy) * Math.hypot(vx, vy);
  return lengths > 0 && (ux * vx + uy * vy) / lengths < CORNER_COS;
}
