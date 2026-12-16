/** A point mark: a circle, or a commit glyph with stems above and below. */
export type Dot = {
  readonly x: number;
  readonly y: number;
  readonly r: number;
  readonly kind: 'circle' | 'commit';
};

/** The outline of a dot, as one SVG path. The charts and the analytics blocks draw their marks with it. */
export function dotPath<D extends Dot>(dot: D) {
  const { x, y, r } = dot;
  const circle = `M ${x - r},${y} a ${r},${r} 0 1 0 ${2 * r},0 a ${r},${r} 0 1 0 ${-2 * r},0 Z`;
  return dot.kind === 'commit' ? `${circle} M ${x},${y - 9} v 6 M ${x},${y + 3} v 6` : circle;
}
