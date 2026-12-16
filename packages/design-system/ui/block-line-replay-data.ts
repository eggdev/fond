const clampY = (v: number) => Math.min(100, Math.max(0, v)).toFixed(3);

/** A smooth path through points in a 0–100 box, kept inside it. */
export function smoothSpline(pts: ReadonlyArray<readonly [number, number]>): string {
  const [first] = pts;
  if (first === undefined) {
    return '';
  }
  if (pts.length === 1) {
    return `M ${first[0]} ${first[1]}`;
  }
  let d = `M ${first[0].toFixed(3)} ${first[1].toFixed(3)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)] ?? first;
    const p1 = pts[i] ?? first;
    const p2 = pts[i + 1] ?? p1;
    const p3 = pts[Math.min(pts.length - 1, i + 2)] ?? p2;
    const t = 1 / 6;
    d += ` C ${(p1[0] + (p2[0] - p0[0]) * t).toFixed(3)} ${clampY(p1[1] + (p2[1] - p0[1]) * t)} ${(p2[0] - (p3[0] - p1[0]) * t).toFixed(3)} ${clampY(p2[1] - (p3[1] - p1[1]) * t)} ${p2[0].toFixed(3)} ${p2[1].toFixed(3)}`;
  }
  return d;
}

export const REPLAY_SPEEDS = [
  { value: '1', label: '1x' },
  { value: '2', label: '2x' },
  { value: '4', label: '4x' },
] as const;
