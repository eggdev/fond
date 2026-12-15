import * as Native from '@effect/ui-native/Native';
import type { IconStackOptions } from '@repo/design-system/ui/icon-stack-options';
import { icon } from '@repo/design-system/ui/native/icon';
import * as SvgPaint from '@repo/design-system/ui/native/internal/svg-paint';
import { iconStack as iconStackStyles } from '@repo/design-system/ui/native/styles/icon-stack';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const svg = Native.defineView(() => new Native.ViewElement<never, never>('iconStackSvg'), {
  viewName: (_, host) => (host.os === 'android' ? 'RNSVGSvgViewAndroid' : 'RNSVGSvgView'),
  defaults: { minX: 0, minY: 0, vbWidth: 72, vbHeight: 81, align: 'xMidYMid', meetOrSlice: 0 },
});
const group = Native.defineView(() => new Native.ViewElement<never, never>('iconStackGroup'), {
  viewName: 'RNSVGGroup',
});
const path = Native.defineView(() => new Native.Element<never, never>('iconStackPath'), {
  viewName: 'RNSVGPath',
  defaults: { strokeLinecap: 1, strokeLinejoin: 1, fill: null },
  props: SvgPaint.svgPaints,
});
const edge =
  'M42.2538 2.046C41.4408 1.6325 40.3965 1.6677 39.2612 2.2424L7.9616 18.1934C5.3895 19.5039 3.301 23.1064 3.301 26.2322V64.3226C3.301 66.0677 3.9458 67.2943 4.962 67.8199L1.8363 66.229C0.8201 65.7104 0.1753 64.4771 0.1753 62.732V24.6412C0.1753 21.5085 2.2638 17.913 4.8359 16.6024L36.1355 0.6515C37.2778 0.0698 38.322 0.0416 39.128 0.4551L42.2538 2.046Z';
const face =
  'M42.2545 2.0456C43.2707 2.5643 43.9155 3.7979 43.9155 5.543V43.6337C43.9155 46.7665 41.827 50.3616 39.2549 51.6722L7.9554 67.6235C6.813 68.2052 5.7687 68.2331 4.9628 67.8196C3.9465 67.301 3.3018 66.0673 3.3018 64.3222V26.2318C3.3018 23.0991 5.3903 19.5036 7.9624 18.193L39.2619 2.2421C40.4043 1.6604 41.4486 1.6321 42.2545 2.0456Z';

export function iconStack<M>(h: ThemedH<M>, options: IconStackOptions = {}) {
  const s = iconStackStyles(h.reads.theme);
  const layer = (key: string, x: number, y: number, opacity: number, active = false) =>
    group
      .key(key)
      .prop('opacity', opacity)
      .prop('matrix', [1, 0, 0, 1, x, y])
      .children(
        ...[edge, face].map((d) =>
          path
            .prop('d', d)
            .prop('fill', h.reads.theme.bg)
            .prop('stroke', h.reads.theme.fg)
            .prop('strokeWidth', 0.5)
            .prop('strokeOpacity', active ? 0.3 : 0.2),
        ),
      );
  const root = h.view.style(s.root.view);
  return (options.className ? root.prop('className', options.className) : root).children(
    svg
      .style({ width: 72, height: 81 })
      .prop('bbWidth', 72)
      .prop('bbHeight', 81)
      .prop('accessible', false)
      .children(
        layer('back', 0, 0, 0.4),
        layer('mid', 13.65, 6.04, 0.6),
        layer('front', 27.32, 12.08, 0.8, true),
      ),
    options.icon &&
      h.view
        .style({
          ...s.content.view,
          marginLeft: -12,
          marginTop: -12,
          transform: [{ skewY: '-26deg' }, { scaleX: 0.9 }],
        })
        .children(icon(h, { icon: options.icon, size: options.iconSize ?? 24 })),
  );
}
