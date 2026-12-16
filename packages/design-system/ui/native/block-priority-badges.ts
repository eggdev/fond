import * as BlockLabels from '@repo/design-system/ui/block-labels';
import * as UiBlockPriorityBadgesOptions from '@repo/design-system/ui/block-priority-badges-options';
import type {
  BlockPriorityBadgeOptions,
  BlockPriorityBadgesOptions,
} from '@repo/design-system/ui/block-priority-badges-options';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { badge as uiBadge } from '@repo/design-system/ui/native/badge';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

/** One priority tag, colored by its status role. */
export function blockPriorityBadge<M>(h: ThemedH<M>, options: BlockPriorityBadgeOptions) {
  const l = BlockLabels.withLabels(
    UiBlockPriorityBadgesOptions.blockPriorityBadgesLabels,
    options.labels,
  );
  const badge = uiBadge(h, {
    variant: UiBlockPriorityBadgesOptions.PRIORITY_VARIANT[options.priority],
    label: l[options.priority],
  });
  return options.key === undefined ? badge : badge.key(options.key);
}

/** The priority tags, most pressing first, in a wrapping row. */
export function blockPriorityBadges<M>(h: ThemedH<M>, options: BlockPriorityBadgesOptions = {}) {
  const l = BlockLabels.withLabels(
    UiBlockPriorityBadgesOptions.blockPriorityBadgesLabels,
    options.labels,
  );
  const row = h.view
    .prop('accessibilityRole', 'list')
    .prop('accessibilityLabel', l.list)
    .style({
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: NativeTokens.nativeMetrics.spacing * 2,
    })
    .children(
      (options.priorities ?? UiBlockPriorityBadgesOptions.PRIORITY_ORDER).map((priority) =>
        blockPriorityBadge(h, { priority, key: priority, labels: l }),
      ),
    );
  return options.key === undefined ? row : row.key(options.key);
}
