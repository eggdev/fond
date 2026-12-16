import * as OrbsOptions from '@repo/design-system/ui/orbs-options';
import type {
  HelixVariant,
  LatticeVariant,
  LensVariant,
  MorphVariant,
  OrbFamily,
  OrbVariant,
  RingVariant,
} from '@repo/design-system/ui/orbs-options';

/** The stage the geometry is tuned on; `--orb-k` scales it to `size`. */
export const ORB_STAGE = 28;
/** Default rendered size: 20x20 indicator box. */
export const ORB_DEFAULT_SIZE = 20;

const LATTICE_SET: ReadonlySet<string> = new Set(OrbsOptions.LATTICE_VARIANTS);
const RING_SET: ReadonlySet<string> = new Set(OrbsOptions.RING_VARIANTS);
const HELIX_SET: ReadonlySet<string> = new Set(OrbsOptions.HELIX_VARIANTS);
const MORPH_SET: ReadonlySet<string> = new Set(OrbsOptions.MORPH_VARIANTS);

export const isLatticeVariant = (v: OrbVariant): v is LatticeVariant => LATTICE_SET.has(v);
export const isRingVariant = (v: OrbVariant): v is RingVariant => RING_SET.has(v);
export const isHelixVariant = (v: OrbVariant): v is HelixVariant => HELIX_SET.has(v);
export const isMorphVariant = (v: OrbVariant): v is MorphVariant => MORPH_SET.has(v);

export function orbFamily(v: OrbVariant): OrbFamily {
  if (isLatticeVariant(v)) {
    return 'lattice';
  }
  if (isRingVariant(v)) {
    return 'ring';
  }
  if (isHelixVariant(v)) {
    return 'helix';
  }
  return isMorphVariant(v) ? 'morph' : 'lens';
}

export const orbLabel = (variant: OrbVariant, label?: string): string =>
  label ?? `${OrbsOptions.ORB_TASKS[variant]}…`;

// --- Lattice (3x3 grid) ---
const N = 3;
const PITCH = 6;
const MID = (N - 1) / 2;
const RING_WALK: ReadonlyArray<readonly [number, number]> = [
  [0, 0],
  [1, 0],
  [2, 0],
  [2, 1],
  [2, 2],
  [1, 2],
  [0, 2],
  [0, 1],
];
const RING_INDEX = new Map(RING_WALK.map(([x, y], i) => [`${x},${y}`, i]));

function cellDelay(v: LatticeVariant, x: number, y: number): number {
  const dx = x - MID;
  const dy = y - MID;
  if (v === 'S1') {
    return Math.hypot(dx, dy) * 700 - (dx === 0 && dy === 0 ? 180 : 0);
  }
  if (v === 'S2') {
    return ((x + y) / (2 * (N - 1))) * 1500;
  }
  if (v === 'S4') {
    return (x / (N - 1)) * 1100;
  }
  const i = RING_INDEX.get(`${x},${y}`);
  if (i === undefined) {
    return 0;
  }
  if (v === 'S3') {
    return -(((RING_WALK.length - i) % RING_WALK.length) / RING_WALK.length) * 1700;
  }
  return -(((i * 3) % RING_WALK.length) / RING_WALK.length) * 1700;
}

export type LatticeCell = {
  readonly key: string;
  readonly left: number;
  readonly top: number;
  readonly delay: number;
  readonly still: boolean;
  readonly mid: boolean;
  readonly restOpacity: number;
};

export function latticeCells(v: LatticeVariant): ReadonlyArray<LatticeCell> {
  const cells: LatticeCell[] = [];
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const still = (v === 'S3' || v === 'S5') && !RING_INDEX.has(`${x},${y}`);
      const mid = x === MID && y === MID;
      let restOpacity = 0.35;
      if (still) {
        restOpacity = 0.14;
      } else if (mid) {
        restOpacity = 0.95;
      } else if (x === 0 && y === 0) {
        restOpacity = 0.72;
      }
      cells.push({
        key: `${x},${y}`,
        left: x * PITCH,
        top: y * PITCH,
        delay: cellDelay(v, x, y),
        still,
        mid,
        restOpacity,
      });
    }
  }
  return cells;
}

// --- Lens (overlapping circles at depth) ---
export type LensShape = {
  readonly key: 'a' | 'b' | 'c' | 'd';
  readonly cx: number;
  readonly cy: number;
  readonly r: number;
  readonly opacity: number;
  readonly ox?: number | undefined;
  readonly oy?: number | undefined;
  readonly delayMs: number;
};

const LENS_TABLE: Readonly<globalThis.Record<LensVariant, ReadonlyArray<LensShape>>> = {
  B1: [
    { key: 'a', cx: 9.5, cy: 9.5, r: 3, opacity: 1, ox: -4.5, oy: -4.5, delayMs: 0 },
    { key: 'b', cx: 18.5, cy: 9.5, r: 3, opacity: 0.45, ox: 4.5, oy: -4.5, delayMs: -3000 },
    { key: 'c', cx: 18.5, cy: 18.5, r: 3, opacity: 0.25, ox: 4.5, oy: 4.5, delayMs: -2000 },
    { key: 'd', cx: 9.5, cy: 18.5, r: 3, opacity: 0.18, ox: -4.5, oy: 4.5, delayMs: -1000 },
  ],
  B2: [
    { key: 'a', cx: 14, cy: 20.5, r: 3.5, opacity: 1, delayMs: 0 },
    { key: 'b', cx: 19.6, cy: 10.75, r: 3, opacity: 0.55, delayMs: -1100 },
    { key: 'c', cx: 8.4, cy: 10.75, r: 2.5, opacity: 0.3, delayMs: -2200 },
  ],
  B3: [
    { key: 'a', cx: 14, cy: 14, r: 2.5, opacity: 1, delayMs: 0 },
    { key: 'b', cx: 14, cy: 14, r: 5.5, opacity: 0.38, delayMs: -1400 },
    { key: 'c', cx: 14, cy: 14, r: 8.5, opacity: 0.16, delayMs: -2800 },
  ],
  B4: [
    { key: 'a', cx: 14, cy: 9, r: 3.5, opacity: 1, delayMs: 0 },
    { key: 'b', cx: 14, cy: 14, r: 4.2, opacity: 0.28, delayMs: 0 },
  ],
  B5: [
    { key: 'a', cx: 14, cy: 14, r: 3.5, opacity: 1, delayMs: 0 },
    { key: 'b', cx: 14, cy: 14, r: 4.2, opacity: 0.26, delayMs: 0 },
    { key: 'c', cx: 21, cy: 14, r: 2.2, opacity: 0.22, delayMs: -1400 },
  ],
};

export const lensShapes = (v: LensVariant): ReadonlyArray<LensShape> => LENS_TABLE[v];

// --- Ring (8 dots on a circle) ---
const RING_N = 8;
const RING_R = 8;
const RING_DURATIONS: Readonly<globalThis.Record<RingVariant, number>> = {
  C1: 1600,
  C2: 2000,
  C3: 1800,
  C4: 1600,
  C5: 2200,
};

export type RingDot = {
  readonly key: number;
  readonly rx: number;
  readonly ry: number;
  readonly delay: number;
  readonly opacity: number;
};

function ringDelay(v: RingVariant, i: number): number {
  const dur = RING_DURATIONS[v];
  if (v === 'C4') {
    return i % 2 === 0 ? 0 : -(dur / 2);
  }
  if (v === 'C5') {
    return -(((i * 3) % RING_N) / RING_N) * dur;
  }
  return -((RING_N - 1 - i) / RING_N) * dur;
}

function ringDotOpacity(v: RingVariant, i: number): number {
  if (v === 'C4') {
    return i % 2 === 0 ? 0.95 : 0.25;
  }
  return 0.22 + (i / (RING_N - 1)) * 0.78;
}

export function ringDots(v: RingVariant): ReadonlyArray<RingDot> {
  return globalThis.Array.from({ length: RING_N }, (_, i) => {
    const angle = (i / RING_N) * Math.PI * 2 - Math.PI / 2;
    return {
      key: i,
      rx: Math.cos(angle) * RING_R,
      ry: Math.sin(angle) * RING_R,
      delay: ringDelay(v, i),
      opacity: ringDotOpacity(v, i),
    };
  });
}

// --- Helix (dotted globe) ---
const GLOBE_R = 8.5;
const GLOBE_TILT = (14 * Math.PI) / 180;
const GLOBE_STEPS = 8;
const GLOBE_LATS: ReadonlyArray<number> = [52, 26, 0, -26, -52];

function projectGlobe(x: number, y: number, z: number, spin: number) {
  const cs = Math.cos(spin);
  const ss = Math.sin(spin);
  const x1 = x * cs - z * ss;
  const z1 = x * ss + z * cs;
  const ct = Math.cos(GLOBE_TILT);
  const st = Math.sin(GLOBE_TILT);
  return { x: x1, y: y * ct - z1 * st, z: y * st + z1 * ct };
}

function globeOpacity(z: number): number {
  const t = Math.max(0, Math.min(1, (z / GLOBE_R + 0.15) / 1.15));
  return 0.12 + 0.88 * t * t;
}

export type GlobeDot = {
  readonly key: number;
  readonly x: number;
  readonly y: number;
  readonly opacity: number;
  readonly vars: Readonly<globalThis.Record<string, string>>;
};

export function globeDots(v: HelixVariant): ReadonlyArray<GlobeDot> {
  const dots: GlobeDot[] = [];
  let idx = 0;
  for (const [ringIndex, lat] of GLOBE_LATS.entries()) {
    const latRad = (lat * Math.PI) / 180;
    const y0 = Math.sin(latRad) * GLOBE_R;
    const ringR = Math.cos(latRad) * GLOBE_R;
    const dir = (v === 'G2' || v === 'G3' || v === 'G4') && ringIndex % 2 === 1 ? -1 : 1;
    for (let j = 0; j < 8; j++) {
      const lon = (j / 8) * Math.PI * 2;
      const x0 = Math.cos(lon) * ringR;
      const z0 = Math.sin(lon) * ringR;
      const vars: globalThis.Record<string, string> = {};
      let firstX = 0;
      let firstY = 0;
      let firstO = 0.5;
      for (let k = 0; k < GLOBE_STEPS; k++) {
        const sc = v === 'G5' && k % 2 === 1 ? 0.86 : 1;
        const p = projectGlobe(x0 * sc, y0 * sc, z0 * sc, dir * (k / GLOBE_STEPS) * Math.PI * 2);
        const o = globeOpacity(p.z);
        if (k === 0) {
          firstX = p.x;
          firstY = -p.y;
          firstO = o;
        }
        vars[`--g${k}x`] = `${p.x.toFixed(2)}px`;
        vars[`--g${k}y`] = `${(-p.y).toFixed(2)}px`;
        vars[`--g${k}o`] = o.toFixed(3);
      }
      dots.push({ key: idx, x: firstX, y: firstY, opacity: firstO, vars });
      idx++;
    }
  }
  return dots;
}

// --- Morph (8 dots morphing between shapes) ---
const MORPH_N = 8;
const MORPH_R = 7;
type ShapeFn = (i: number) => readonly [number, number];

function interpolateCorners(
  corners: ReadonlyArray<readonly [number, number]>,
  t: number,
): readonly [number, number] {
  const side = Math.floor(t) % 4;
  const frac = t - Math.floor(t);
  const from = corners[side] ?? [0, 0];
  const to = corners[(side + 1) % 4] ?? [0, 0];
  return [from[0] + (to[0] - from[0]) * frac, from[1] + (to[1] - from[1]) * frac];
}

const circleAt =
  (radius: number, turn = 0): ShapeFn =>
  (i) => {
    const a = (i / MORPH_N) * Math.PI * 2 - Math.PI / 2 + turn;
    return [Math.cos(a) * radius, Math.sin(a) * radius];
  };
const shapeCircle = circleAt(MORPH_R);
const shapeCenter = circleAt(1.5);
const shapeSquare: ShapeFn = (i) => {
  const h = MORPH_R * 0.85;
  return interpolateCorners(
    [
      [-h, -h],
      [h, -h],
      [h, h],
      [-h, h],
    ],
    ((i / MORPH_N) * 4 + 0.5) % 4,
  );
};
const shapeDiamond: ShapeFn = (i) =>
  interpolateCorners(
    [
      [0, -MORPH_R],
      [MORPH_R, 0],
      [0, MORPH_R],
      [-MORPH_R, 0],
    ],
    (i / MORPH_N) * 4,
  );
const shapeScatter: ShapeFn = (i) => {
  const a = (i / MORPH_N) * Math.PI * 2 - Math.PI / 2;
  return [-Math.cos(a) * MORPH_R, Math.sin(a) * MORPH_R];
};

const MORPH_TABLE: Readonly<
  globalThis.Record<MorphVariant, readonly [ShapeFn, ShapeFn, ShapeFn, ShapeFn]>
> = {
  M1: [shapeCircle, shapeSquare, shapeDiamond, shapeSquare],
  M2: [shapeCenter, shapeCircle, shapeCenter, shapeCircle],
  M3: [
    circleAt(MORPH_R, 0),
    circleAt(MORPH_R, Math.PI / 2),
    circleAt(MORPH_R, Math.PI),
    circleAt(MORPH_R, Math.PI * 1.5),
  ],
  M4: [shapeCircle, shapeDiamond, shapeCircle, shapeDiamond],
  M5: [shapeCircle, shapeScatter, shapeCircle, shapeScatter],
};

export type MorphDot = {
  readonly key: number;
  readonly x: number;
  readonly y: number;
  readonly m1: string;
  readonly m2: string;
  readonly m3: string;
  readonly m4: string;
  readonly delay?: string | undefined;
  readonly depth?: string | undefined;
};

export function morphDots(v: MorphVariant): ReadonlyArray<MorphDot> {
  const [s1, s2, s3, s4] = MORPH_TABLE[v];
  return globalThis.Array.from({ length: MORPH_N }, (_, i) => {
    const [x1, y1] = s1(i);
    const [x2, y2] = s2(i);
    const [x3, y3] = s3(i);
    const [x4, y4] = s4(i);
    return {
      key: i,
      x: x1,
      y: y1,
      m1: `${x1.toFixed(1)}px, ${y1.toFixed(1)}px`,
      m2: `${x2.toFixed(1)}px, ${y2.toFixed(1)}px`,
      m3: `${x3.toFixed(1)}px, ${y3.toFixed(1)}px`,
      m4: `${x4.toFixed(1)}px, ${y4.toFixed(1)}px`,
      delay: v === 'M5' ? `${-i * 10}ms` : undefined,
      depth:
        v === 'M5'
          ? Math.abs(Math.cos((i / MORPH_N) * Math.PI * 2 - Math.PI / 2)).toFixed(2)
          : undefined,
    };
  });
}

/** SVG path for a solid circle, safe on web and iOS Fabric RNSVGPath. */
export function orbCirclePath(cx: number, cy: number, r: number): string {
  return `M ${(cx - r).toFixed(2)},${cy.toFixed(2)} a ${r.toFixed(2)},${r.toFixed(2)} 0 1 0 ${(2 * r).toFixed(2)},0 a ${r.toFixed(2)},${r.toFixed(2)} 0 1 0 ${(-2 * r).toFixed(2)},0 Z`;
}
