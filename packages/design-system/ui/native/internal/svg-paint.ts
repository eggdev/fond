import type * as Native from '@effect/ui-native/Native';

/** Fabric requires a payload for every solid SVG brush. An absent paint is null. */
export function svgBrush<T>(value: T, processColor: (value: T) => unknown) {
  if (value === null || value === undefined || value === 'none') {
    return null;
  }
  if (value === 'currentColor') {
    return { type: 2 };
  }
  const reference = typeof value === 'string' ? /^url\(#([^)]+)\)$/u.exec(value) : null;
  if (reference) {
    return { type: 1, brushRef: reference[1] };
  }
  const payload = processColor(value);
  return payload === null || payload === undefined ? null : { type: 0, payload };
}

export const svgPaints = {
  fill: (node, value, host) => host.set(node, 'fill', svgBrush(value, host.color)),
  stroke: (node, value, host) => host.set(node, 'stroke', svgBrush(value, host.color)),
} satisfies NonNullable<Native.ViewKind['props']>;
