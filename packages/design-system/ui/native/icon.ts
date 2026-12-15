import * as Native from '@effect/ui-native/Native';
import * as IconPath from '@repo/design-system/ui/icon-path';
import * as SvgPaint from '@repo/design-system/ui/native/internal/svg-paint';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { IconOptions } from '@repo/design-system/ui/options';

const canvas = Native.defineView(() => new Native.ViewElement<never, never>('iconSvg'), {
  viewName: (_, host) => (host.os === 'android' ? 'RNSVGSvgViewAndroid' : 'RNSVGSvgView'),
  defaults: { minX: 0, minY: 0, vbWidth: 24, vbHeight: 24, align: 'xMidYMid', meetOrSlice: 0 },
});
const vector = Native.defineView(() => new Native.Element<never, never>('iconPath'), {
  viewName: 'RNSVGPath',
  defaults: { strokeLinecap: 1, strokeLinejoin: 1, fill: null },
  props: SvgPaint.svgPaints,
});

export function icon<M>(h: ThemedH<M>, options: IconOptions) {
  const { size, strokeWidth } = IconPath.iconMetrics(options);
  const color = options.color ?? h.reads.theme.fg;
  return canvas
    .style({ width: size, height: size })
    .prop('bbWidth', size)
    .prop('bbHeight', size)
    .prop('accessible', options.label !== undefined)
    .prop('accessibilityLabel', options.label)
    .prop('accessibilityElementsHidden', options.label === undefined)
    .prop('accessibilityRole', 'image')
    .children(
      options.icon.map((shape) => {
        const { fill } = shape[1];
        return vector
          .prop('d', IconPath.iconPath(shape))
          .prop('stroke', color)
          .prop('strokeWidth', strokeWidth)
          .prop('fill', fill === 'currentColor' ? color : (fill ?? 'none'));
      }),
    );
}
