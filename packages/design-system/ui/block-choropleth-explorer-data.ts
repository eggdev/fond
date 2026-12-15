export const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

export const STEPS = 5;
/** A step of the sequential scale, fewer to more, as its data role. */
export const stepColorCss = (step: number) => `var(--data-scale-${Math.min(5, step + 1)})`;

export const HEX_W = 17.32;
const ROW_STEP = 15;
export const HEX_R = 9.4;
export const VIEW = { width: 77.94, height: 65 };
export const ZOOM = 2.1;

export const MARKER_SPOTS: ReadonlyArray<ReadonlyArray<readonly [number, number]>> = [
  [],
  [[0, 0]],
  [
    [-0.32, -0.28],
    [0.3, 0.28],
  ],
  [
    [-0.35, -0.35],
    [0.3, -0.08],
    [-0.05, 0.45],
  ],
  [
    [-0.35, -0.4],
    [0.35, -0.2],
    [-0.3, 0.3],
    [0.25, 0.48],
  ],
];

export type HexShape = {
  readonly d: string;
  readonly cx: number;
  readonly cy: number;
  readonly top: number;
};

/** Each region's hexagon in the `VIEW` box, from its column and row. */
export function hexShapes(
  regions: ReadonlyArray<{ readonly col: number; readonly row: number }>,
): ReadonlyArray<HexShape> {
  if (regions.length === 0) {
    return [];
  }
  const raw = regions.map((r) => {
    const cx = r.col * HEX_W;
    const cy = -((3 - r.row) * ROW_STEP + HEX_R);
    return globalThis.Array.from({ length: 6 }, (_, k) => {
      const angle = (Math.PI / 180) * (60 * k - 30);
      return [cx + HEX_R * Math.cos(angle), cy - HEX_R * Math.sin(angle)] as const;
    });
  });

  const allPts = raw.flat();
  const minX = Math.min(...allPts.map((p) => p[0]));
  const maxX = Math.max(...allPts.map((p) => p[0]));
  const minY = Math.min(...allPts.map((p) => p[1]));
  const maxY = Math.max(...allPts.map((p) => p[1]));
  const scale = Math.min(VIEW.width / (maxX - minX), VIEW.height / (maxY - minY));
  const tx = (VIEW.width - scale * (maxX - minX)) / 2 - scale * minX;
  const ty = (VIEW.height - scale * (maxY - minY)) / 2 - scale * minY;

  return raw.map((pts) => {
    const projected = pts.map(([x, y]) => [x * scale + tx, y * scale + ty] as const);
    const xs = projected.map((p) => p[0]);
    const ys = projected.map((p) => p[1]);
    const x0 = Math.min(...xs);
    const x1 = Math.max(...xs);
    const y0 = Math.min(...ys);
    const y1 = Math.max(...ys);
    const d = `${projected
      .map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(2)},${y.toFixed(2)}`)
      .join('')}Z`;
    return { d, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, top: y0 };
  });
}

/** Region indexes from the highest value to the lowest. */
export const rankedBy = (values: ReadonlyArray<number>): ReadonlyArray<number> =>
  values.map((_, i) => i).toSorted((a, b) => (values[b] ?? 0) - (values[a] ?? 0));
