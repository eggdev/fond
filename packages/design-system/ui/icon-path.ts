import type { IconOptions, IconShape } from '@repo/design-system/ui/options';
import { Match } from 'effect';

export function iconMetrics(options: IconOptions) {
  const size = options.size ?? 24;
  const stroke = options.strokeWidth ?? 2;
  return {
    size,
    strokeWidth: options.absoluteStrokeWidth && size > 0 ? (stroke * 24) / size : stroke,
  };
}

/** Lucide's seven SVG primitives. Fabric draws the same subpaths in its 24-unit viewBox. */
export function iconPath([tag, attributes]: IconShape): string {
  const num = (key: string) => Number(attributes[key] ?? 0);
  return Match.value(tag).pipe(
    Match.when('path', () => String(attributes['d'] ?? '')),
    Match.when('line', () => `M ${num('x1')} ${num('y1')} L ${num('x2')} ${num('y2')}`),
    Match.whenOr(
      'polygon',
      'polyline',
      () => `M ${String(attributes['points'] ?? '')}${tag === 'polygon' ? ' Z' : ''}`,
    ),
    Match.whenOr('ellipse', 'circle', () => {
      const x = num('cx');
      const y = num('cy');
      const rx = num(tag === 'circle' ? 'r' : 'rx');
      const ry = num(tag === 'circle' ? 'r' : 'ry');
      return `M ${x + rx} ${y} A ${rx} ${ry} 0 1 0 ${x - rx} ${y} A ${rx} ${ry} 0 1 0 ${x + rx} ${y} Z`;
    }),
    Match.when('rect', () => {
      const x = num('x');
      const y = num('y');
      const w = num('width');
      const h = num('height');
      const rx = Math.min(w / 2, Number(attributes['rx'] ?? attributes['ry'] ?? 0));
      const ry = Math.min(h / 2, Number(attributes['ry'] ?? attributes['rx'] ?? 0));
      if (!rx || !ry) {
        return `M ${x} ${y} h ${w} v ${h} h ${-w} Z`;
      }
      const a = `a ${rx} ${ry} 0 0 1`;
      return `M ${x + rx} ${y} h ${w - 2 * rx} ${a} ${rx} ${ry} v ${h - 2 * ry} ${a} ${-rx} ${ry} h ${2 * rx - w} ${a} ${-rx} ${-ry} v ${2 * ry - h} ${a} ${rx} ${-ry} Z`;
    }),
    Match.orElse(() => {
      throw new Error(`Unsupported icon shape: ${tag}`);
    }),
  );
}
