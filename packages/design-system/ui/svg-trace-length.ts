/**
 * The length of SVG path data, for native. The Fabric path has no `pathLength`,
 * so a dash that draws a stroke needs the real length. Reads M L H V C S Q T A Z,
 * absolute and relative; arc flags need a space after them.
 */
type Point = readonly [number, number];

const ARITY: Readonly<globalThis.Record<string, number>> = {
  m: 2,
  l: 2,
  h: 1,
  v: 1,
  c: 6,
  s: 4,
  q: 4,
  t: 2,
  a: 7,
  z: 0,
};
/** After the first pair of a move, further pairs are lines. */
const IMPLICIT: Readonly<globalThis.Record<string, string>> = { M: 'L', m: 'l' };
const STEPS = 48;

const lengthOf = (points: ReadonlyArray<Point>) => {
  let total = 0;
  for (let index = 1; index < points.length; index += 1) {
    const from = points[index - 1] ?? [0, 0];
    const to = points[index] ?? from;
    total += Math.hypot(to[0] - from[0], to[1] - from[1]);
  }
  return total;
};

const lerp = (from: Point, to: Point, t: number): Point => [
  from[0] + (to[0] - from[0]) * t,
  from[1] + (to[1] - from[1]) * t,
];

/** One de Casteljau step: the points between each neighbouring pair. */
const collapse = (level: ReadonlyArray<Point>, t: number) =>
  level.slice(1).map((next, index) => lerp(level[index] ?? next, next, t));

/** A Bezier point of any degree. */
const bezierAt = (controls: ReadonlyArray<Point>, t: number): Point => {
  let level = controls;
  while (level.length > 1) {
    level = collapse(level, t);
  }
  return level[0] ?? [0, 0];
};

const bezierLength = (controls: ReadonlyArray<Point>) =>
  lengthOf(
    globalThis.Array.from({ length: STEPS + 1 }, (_, step) => bezierAt(controls, step / STEPS)),
  );

/** An elliptical arc by its endpoints (SVG implementation notes F.6.5), sampled along its angle. */
function arcLength(from: Point, args: ReadonlyArray<number>) {
  const [rxIn = 0, ryIn = 0, rotation = 0, largeArc = 0, sweep = 0, x = 0, y = 0] = args;
  let rx = Math.abs(rxIn);
  let ry = Math.abs(ryIn);
  if ((from[0] === x && from[1] === y) || rx === 0 || ry === 0) {
    return Math.hypot(x - from[0], y - from[1]);
  }
  const phi = (rotation * Math.PI) / 180;
  const cos = Math.cos(phi);
  const sin = Math.sin(phi);
  const dx = (from[0] - x) / 2;
  const dy = (from[1] - y) / 2;
  const x1 = cos * dx + sin * dy;
  const y1 = -sin * dx + cos * dy;
  const scale = (x1 * x1) / (rx * rx) + (y1 * y1) / (ry * ry);
  if (scale > 1) {
    rx *= Math.sqrt(scale);
    ry *= Math.sqrt(scale);
  }
  const numerator = rx * rx * ry * ry - rx * rx * y1 * y1 - ry * ry * x1 * x1;
  const denominator = rx * rx * y1 * y1 + ry * ry * x1 * x1;
  const coefficient =
    (largeArc === sweep ? -1 : 1) * Math.sqrt(Math.max(0, numerator / denominator));
  const cx = (coefficient * rx * y1) / ry;
  const cy = (-coefficient * ry * x1) / rx;
  const start = Math.atan2((y1 - cy) / ry, (x1 - cx) / rx);
  let delta = Math.atan2((-y1 - cy) / ry, (-x1 - cx) / rx) - start;
  if (sweep === 0 && delta > 0) {
    delta -= 2 * Math.PI;
  } else if (sweep === 1 && delta < 0) {
    delta += 2 * Math.PI;
  }
  return lengthOf(
    globalThis.Array.from({ length: STEPS * 2 + 1 }, (_, step) => {
      const angle = start + (delta * step) / (STEPS * 2);
      return [
        cos * rx * Math.cos(angle) - sin * ry * Math.sin(angle),
        sin * rx * Math.cos(angle) + cos * ry * Math.sin(angle),
      ] as const;
    }),
  );
}

type Segment = { readonly command: string; readonly args: ReadonlyArray<number> };

const segmentsOf = (d: string): Segment[] =>
  [...d.matchAll(/[mlhvcsqtaz][^mlhvcsqtaz]*/giu)].flatMap(([chunk = '']) => {
    const command = chunk.charAt(0);
    const arity = ARITY[command.toLowerCase()] ?? 0;
    const numbers = (chunk.slice(1).match(/-?(?:\d+\.?\d*|\.\d+)/gu) ?? []).map(Number);
    if (arity === 0) {
      return [{ command, args: [] }];
    }
    const repeat = IMPLICIT[command] ?? command;
    return globalThis.Array.from({ length: Math.floor(numbers.length / arity) }, (_, index) => ({
      command: index === 0 ? command : repeat,
      args: numbers.slice(index * arity, (index + 1) * arity),
    }));
  });

type Pen = {
  readonly at: Point;
  readonly origin: Point;
  /** The last control point, which `S` and `T` reflect. */
  readonly control: Point | undefined;
  readonly kind: string;
};

type Step = { readonly length: number; readonly next: Point; readonly control?: Point };

const reflect = (at: Point, control: Point | undefined, kinds: string, last: string): Point =>
  control !== undefined && kinds.includes(last)
    ? [2 * at[0] - control[0], 2 * at[1] - control[1]]
    : at;

/** Where a move, line, horizontal, vertical or close command ends. */
function lineTarget(pen: Pen, kind: string, args: ReadonlyArray<number>, base: Point): Point {
  const first = args[0] ?? 0;
  const second = args[1] ?? 0;
  if (kind === 'h') {
    return [first + base[0], pen.at[1]];
  }
  if (kind === 'v') {
    return [pen.at[0], first + base[1]];
  }
  if (kind === 'z') {
    return pen.origin;
  }
  return [first + base[0], second + base[1]];
}

/** M, L, H, V and Z: moves and straight lines. */
function lineStep(pen: Pen, kind: string, args: ReadonlyArray<number>, base: Point): Step {
  const next = lineTarget(pen, kind, args, base);
  return { length: kind === 'm' ? 0 : lengthOf([pen.at, next]), next };
}

/** C, S, Q, T and A: curves and arcs. */
function curveStep(pen: Pen, kind: string, args: ReadonlyArray<number>, base: Point): Step {
  const { at } = pen;
  const abs = (index: number): Point => [
    (args[index] ?? 0) + base[0],
    (args[index + 1] ?? 0) + base[1],
  ];
  if (kind === 'c') {
    return { length: bezierLength([at, abs(0), abs(2), abs(4)]), next: abs(4), control: abs(2) };
  }
  if (kind === 's') {
    const first = reflect(at, pen.control, 'cs', pen.kind);
    return { length: bezierLength([at, first, abs(0), abs(2)]), next: abs(2), control: abs(0) };
  }
  if (kind === 'q') {
    return { length: bezierLength([at, abs(0), abs(2)]), next: abs(2), control: abs(0) };
  }
  if (kind === 't') {
    const control = reflect(at, pen.control, 'qt', pen.kind);
    return { length: bezierLength([at, control, abs(0)]), next: abs(0), control };
  }
  const next = abs(5);
  return { length: arcLength(at, [...args.slice(0, 5), next[0], next[1]]), next };
}

/** The length of `d`, in the units of its view box. */
export function pathLength(d: string): number {
  let total = 0;
  let pen: Pen = { at: [0, 0], origin: [0, 0], control: undefined, kind: '' };
  for (const { command, args } of segmentsOf(d)) {
    const kind = command.toLowerCase();
    const base: Point = command === kind ? pen.at : [0, 0];
    const step = 'mlhvz'.includes(kind)
      ? lineStep(pen, kind, args, base)
      : curveStep(pen, kind, args, base);
    total += step.length;
    pen = {
      at: step.next,
      origin: kind === 'm' ? step.next : pen.origin,
      control: step.control,
      kind,
    };
  }
  return total;
}

const cache = new Map<string, number>();

/** `pathLength`, remembered: a trace asks for the same path on every frame. */
export function cachedPathLength(d: string): number {
  const known = cache.get(d);
  if (known !== undefined) {
    return known;
  }
  const length = pathLength(d);
  cache.set(d, length);
  return length;
}
