import type { AdvancedPieCenterOptions } from '@repo/design-system/ui/chart-options';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as PieGeometry from '@repo/design-system/ui/pie-geometry';

/** The value and label inside a donut hole, sized from the hole as the web's container units size them. */
export function advancedPieCenter<M>(h: ThemedH<M>, options: AdvancedPieCenterOptions) {
  const t = h.reads.theme;
  const metrics = PieGeometry.pieCenterMetrics(options.innerRadius);
  const stacked = options.variant === 'stacked';
  const label = (size: number) =>
    h.text
      .style({
        color: t.fgMuted,
        fontFamily: NativeTokens.nativeMetrics.fontFamily,
        fontSize: size,
        lineHeight: size * 1.5,
      })
      .children(options.label ?? '');
  const value = h.text
    .style({
      color: t.fg,
      fontFamily: NativeTokens.nativeMetrics.fontFamily,
      fontSize: stacked ? 20 : Math.round(metrics.value),
      fontWeight: stacked && options.strong !== true ? '400' : '700',
      lineHeight: stacked ? 28 : Math.round(metrics.value * 1.5),
    })
    .children(options.value);
  return h.view
    .style({
      width: metrics.box,
      height: metrics.box,
      alignItems: 'center',
      justifyContent: 'center',
      gap: stacked ? 4 : 2,
    })
    .prop('pointerEvents', 'none')
    .children(
      stacked ? [label(12), value] : [value, options.label !== undefined && label(metrics.label)],
    );
}
