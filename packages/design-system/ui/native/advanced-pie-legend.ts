import type { AdvancedPieLegendOptions } from '@repo/design-system/ui/chart-options';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

/** The legend of an advanced pie: a marker, a name and a value per slice. Pressing a row highlights its slice. */
export function advancedPieLegend<M>(h: ThemedH<M>, options: AdvancedPieLegendOptions<M>) {
  const t = h.reads.theme;
  const hovered = options.hoveredIndex ?? null;
  return h.view.style({ gap: 8, alignSelf: 'stretch' }).children(
    options.items.map((item, index) =>
      h.view
        .key(item.label)
        .style({
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
          borderRadius: 8,
          paddingVertical: 6,
          paddingHorizontal: 8,
          backgroundColor: hovered === index ? t.surface : 'transparent',
          opacity: hovered === null || hovered === index ? 1 : 0.4,
        })
        .prop('accessible', true)
        .prop('accessibilityRole', 'button')
        .prop('accessibilityLabel', `${item.label}: ${item.value}`)
        .prop('accessibilityState', { selected: hovered === index })
        .on('press', () => options.onHoverChange?.(hovered === index ? null : index))
        .children(
          h.view.style({
            width: 10,
            height: 10,
            borderRadius: 5,
            backgroundColor: item.color,
          }),
          h.text
            .style({
              flex: 1,
              color: t.fg,
              fontFamily: NativeTokens.nativeMetrics.fontFamily,
              fontSize: 14,
              fontWeight: '500',
              lineHeight: 20,
            })
            .children(item.label),
          h.text
            .style({
              color: t.fgMuted,
              fontFamily: NativeTokens.nativeMetrics.fontFamily,
              fontSize: 14,
              lineHeight: 20,
            })
            .children(String(item.value)),
        ),
    ),
  );
}
