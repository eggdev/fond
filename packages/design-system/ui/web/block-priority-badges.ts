import * as BlockLabels from '@repo/design-system/ui/block-labels';
import * as UiBlockPriorityBadgesOptions from '@repo/design-system/ui/block-priority-badges-options';
import type {
  BlockPriorityBadgeOptions,
  BlockPriorityBadgesOptions,
} from '@repo/design-system/ui/block-priority-badges-options';
import { badge as uiBadge } from '@repo/design-system/ui/web/badge';
import { blockPriorityBadgesWeb as web } from '@repo/design-system/ui/web/internal/block-priority-badges.stylex';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

/** One priority tag, colored by its status role. */
export function blockPriorityBadge<M>(h: Html.H<M>, options: BlockPriorityBadgeOptions) {
  const l = BlockLabels.withLabels(
    UiBlockPriorityBadgesOptions.blockPriorityBadgesLabels,
    options.labels,
  );
  const badge = uiBadge(h, {
    variant: UiBlockPriorityBadgesOptions.PRIORITY_VARIANT[options.priority],
    label: l[options.priority],
    className: options.className,
  }).attr('data-priority', options.priority);
  return options.key === undefined ? badge : badge.key(options.key);
}

/** The priority tags, most pressing first, in a wrapping row. */
export function blockPriorityBadges<M>(h: Html.H<M>, options: BlockPriorityBadgesOptions = {}) {
  const l = BlockLabels.withLabels(
    UiBlockPriorityBadgesOptions.blockPriorityBadgesLabels,
    options.labels,
  );
  const list = h.ul
    .class(stylex.props(web.list).className, options.className)
    .attr('aria-label', l.list)
    .children(
      (options.priorities ?? UiBlockPriorityBadgesOptions.PRIORITY_ORDER).map((priority) =>
        h.li.key(priority).children(blockPriorityBadge(h, { priority, labels: l })),
      ),
    );
  return options.key === undefined ? list : list.key(options.key);
}
