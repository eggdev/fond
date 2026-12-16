import type {
  IconTileOptions,
  IconTileSize,
  IconTileVariant,
} from '@repo/design-system/ui/icon-tile-options';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { iconTile as iconTileStyles } from '@repo/design-system/ui/native/styles/icon-tile';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const dimensions: globalThis.Record<IconTileSize, { size: number; icon: number; inset: number }> = {
  xs: { size: 24, icon: 14, inset: 2 },
  sm: { size: 32, icon: 16, inset: 2 },
  default: { size: 40, icon: 18, inset: 3 },
  lg: { size: 48, icon: 22, inset: 3 },
  xl: { size: 56, icon: 28, inset: 4 },
};

export function iconTile<M>(
  h: ThemedH<M>,
  options: IconTileOptions<ReturnType<ThemedH<M>['view']['style']>> = {},
) {
  const styles = iconTileStyles(h.reads.theme);
  const variant: IconTileVariant = options.variant ?? 'outline';
  const size: IconTileSize = options.size ?? 'default';
  const d = dimensions[size];
  const s = styles[variant];
  const tint = options.color ?? h.reads.theme.accent;
  const root = (options.element ?? h.view)
    .style({
      ...styles.root.view,
      ...styles[size === 'default' ? 'defaultSize' : size].view,
      ...s.view,
      width: d.size,
      height: d.size,
      borderRadius:
        options.radius === 'full'
          ? NativeTokens.nativeMetrics.radiusPill
          : Math.min(NativeTokens.nativeMetrics.radiusControl, d.size / 3),
      padding: variant === 'soft' || variant === 'frame' ? d.inset : 0,
      ...(variant === 'soft' ? { backgroundColor: `${tint}1A` } : {}),
      ...(variant === 'frame' ? { backgroundColor: `${h.reads.theme.surface}80` } : {}),
    })
    .prop('data-slot', 'icon-tile')
    .prop('data-variant', variant)
    .prop('data-size', size);
  const layered =
    variant === 'soft' || variant === 'frame'
      ? root.children(
          h.view.style({
            position: 'absolute',
            top: d.inset,
            right: d.inset,
            bottom: d.inset,
            left: d.inset,
            borderRadius: Math.max(
              0,
              Math.min(NativeTokens.nativeMetrics.radiusControl, d.size / 3) - d.inset,
            ),
            borderWidth: 1,
            borderStyle: 'solid',
            borderColor: variant === 'soft' ? `${tint}33` : h.reads.theme.line,
            backgroundColor: variant === 'soft' ? `${tint}0D` : h.reads.theme.surface,
          }),
        )
      : root;
  return options.className ? layered.prop('className', options.className) : layered;
}
