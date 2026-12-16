import * as Native from '@effect/ui-native/Native';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import * as SvgPaint from '@repo/design-system/ui/native/internal/svg-paint';
import { formatHex } from 'culori';

export const chartSurface = Native.defineView(
  () => new Native.ViewElement<never, never>('chartSvg'),
  {
    viewName: (_, host) => (host.os === 'android' ? 'RNSVGSvgViewAndroid' : 'RNSVGSvgView'),
    defaults: { minX: 0, minY: 0, align: 'xMidYMid', meetOrSlice: 0, pointerEvents: 'none' },
  },
);
export const chartPath = Native.defineView(() => new Native.Element<never, never>('chartPath'), {
  viewName: 'RNSVGPath',
  props: SvgPaint.svgPaints,
});
export const chartDefs = Native.defineView(
  () => new Native.ViewElement<never, never>('chartDefs'),
  {
    viewName: 'RNSVGDefs',
  },
);
const gradientNode = Native.defineView(() => new Native.Element<never, never>('chartGradient'), {
  viewName: 'RNSVGLinearGradient',
});

/** Fabric's gradient prop contains alternating offsets and signed ARGB colors. */
export function chartGradient(
  name: string,
  horizontal: boolean,
  stops: ReadonlyArray<readonly [number, string, number]>,
) {
  const gradient = stops.flatMap(([offset, color, opacity]) => {
    const hex = formatHex(color);
    if (!hex) {
      throw new Error(`Invalid SVG gradient color ${color}`);
    }
    const rgb = Number.parseInt(hex.slice(1), 16);
    return [offset, (Math.round(opacity * 255) << 24) | rgb];
  });
  return gradientNode
    .key(name)
    .prop('name', name)
    .prop('x1', '0%')
    .prop('y1', '0%')
    .prop('x2', horizontal ? '100%' : '0%')
    .prop('y2', horizontal ? '0%' : '100%')
    .prop('gradient', gradient);
}
const svgText = Native.defineView(() => new Native.ViewElement<never, never>('chartText'), {
  viewName: 'RNSVGText',
  props: SvgPaint.svgPaints,
});
const tspan = Native.defineView(() => new Native.Element<never, never>('chartSpan'), {
  viewName: 'RNSVGTSpan',
});
export function chartText(
  x: number,
  y: number,
  text: string,
  color: string,
  anchor: 'start' | 'middle' | 'end',
  size = 12,
  weight = 'normal',
  baseline = 'baseline',
) {
  return svgText
    .prop('x', [x])
    .prop('y', [y])
    .prop('font', {
      fontFamily: NativeTokens.nativeMetrics.fontFamily,
      fontSize: size,
      fontWeight: weight,
      textAnchor: anchor,
    })
    .prop('fill', color)
    .prop('propList', ['fill'])
    .prop('alignmentBaseline', baseline)
    .children(tspan.prop('content', text));
}
const textPath = Native.defineView(() => new Native.ViewElement<never, never>('chartTextPath'), {
  viewName: 'RNSVGTextPath',
});
/**
 * Text that runs along the arc of the path named `pathName`, which sits in the surface's defs.
 * Fabric reads the path by name and wants the start offset sent, as the SVG library's own element does.
 */
export function chartArcText(pathName: string, text: string, color: string, size = 12) {
  return svgText
    .prop('font', {
      fontFamily: NativeTokens.nativeMetrics.fontFamily,
      fontSize: size,
      fontWeight: 'normal',
      textAnchor: 'start',
    })
    .prop('fill', color)
    .prop('propList', ['fill'])
    .prop('alignmentBaseline', 'central')
    .children(
      textPath.prop('href', pathName).prop('startOffset', 0).children(tspan.prop('content', text)),
    );
}

/**
 * A chart color as Fabric paints it: a role read such as `var(--data-scale-2)`
 * takes the current theme's value, and any other color passes through.
 */
export function themePaint(
  theme: Readonly<globalThis.Record<string, unknown>>,
  color: string,
): string {
  const role = /^var\(--([\w-]+)\)$/u.exec(color.trim())?.[1];
  if (role === undefined) {
    return color;
  }
  const value = theme[role.replaceAll(/-([a-z\d])/gu, (_, c: string) => c.toUpperCase())];
  return typeof value === 'string' ? value : color;
}
