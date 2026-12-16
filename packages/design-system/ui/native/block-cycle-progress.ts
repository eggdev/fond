import { cycleProgressView } from '@repo/design-system/ui/block-cycle-progress-options';
import type { BlockCycleProgressOptions } from '@repo/design-system/ui/block-cycle-progress-options';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { progress } from '@repo/design-system/ui/native/progress';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function blockCycleProgress<M>(h: ThemedH<M>, options: BlockCycleProgressOptions = {}) {
  const { theme } = h.reads;
  const { name, percent, summary } = cycleProgressView(options);
  const root = h.view.style({ gap: 8, width: '100%' });
  const keyed = options.key === undefined ? root : root.key(options.key);
  return keyed.children(
    h.view
      .style({
        flexDirection: 'row',
        alignItems: 'baseline',
        justifyContent: 'space-between',
        gap: 8,
      })
      .children(
        h.text
          .style({
            fontFamily: NativeTokens.nativeMetrics.fontFamily,
            fontSize: 12,
            lineHeight: 16,
            fontWeight: '500',
            color: theme.fg,
          })
          .children(name),
        h.text
          .style({
            fontFamily: NativeTokens.nativeMetrics.fontFamily,
            fontSize: 12,
            lineHeight: 16,
            fontVariant: ['tabular-nums'],
            color: theme.fgMuted,
          })
          .children(`${percent}%`),
      ),
    progress(h, { value: percent, size: 'sm', label: `${name} progress` }),
    h.text
      .style({
        fontFamily: NativeTokens.nativeMetrics.fontFamily,
        fontSize: 12,
        lineHeight: 16,
        color: theme.fgMuted,
      })
      .children(summary),
  );
}
