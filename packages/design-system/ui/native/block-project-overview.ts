import { defaultProjectCounts } from '@repo/design-system/ui/block-project-overview-data';
import type { BlockProjectOverviewOptions } from '@repo/design-system/ui/block-project-overview-options';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function blockProjectOverview<M>(h: ThemedH<M>, options: BlockProjectOverviewOptions = {}) {
  const { theme } = h.reads;
  const sp = NativeTokens.nativeMetrics.spacing;
  const counts = options.counts ?? defaultProjectCounts;
  const root = options.key === undefined ? h.view : h.view.key(options.key);

  return root
    .prop('accessible', true)
    .prop('accessibilityLabel', 'Project overview')
    .style({ flexDirection: 'column', gap: sp })
    .children(
      counts.map((item) =>
        h.view
          .key(item.id)
          .style({
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingVertical: 5,
          })
          .children(
            h.view.style({ flexDirection: 'row', alignItems: 'center', gap: sp * 2 }).children(
              h.view.prop('accessible', false).style({
                width: sp * 2,
                height: sp * 2,
                borderRadius: 2,
                backgroundColor: nativeColor(item.color),
              }),
              h.text
                .style({
                  fontFamily: NativeTokens.nativeMetrics.fontFamily,
                  fontSize: NativeTokens.nativeMetrics.textCaption,
                  lineHeight: sp * 4,
                  color: theme.fgMuted,
                })
                .children(item.label),
            ),
            h.text
              .style({
                fontFamily: NativeTokens.nativeMetrics.fontFamily,
                fontSize: NativeTokens.nativeMetrics.textCaption,
                lineHeight: sp * 4,
                fontWeight: '700',
                fontVariant: ['tabular-nums'],
                color: theme.fg,
              })
              .children(String(item.count)),
          ),
      ),
    );
}
