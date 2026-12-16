import { timeline as timelineStyles } from '@repo/design-system/ui/styles/timeline';
import type { TimelineItem, TimelineOptions } from '@repo/design-system/ui/timeline-options';
import * as stylex from '@stylexjs/stylex';
import type { View } from 'effect/ui';
import type { Html } from 'effect/ui/html';

const markerStyle = {
  default: timelineStyles.markerDefault,
  success: timelineStyles.markerSuccess,
  warning: timelineStyles.markerWarning,
  destructive: timelineStyles.markerDestructive,
} as const;

export function timeline<M, R = never>(
  h: Html.H<M>,
  options: TimelineOptions<M, View.Input<M, R>>,
) {
  return h.div
    .class(stylex.props(timelineStyles.root).className, options.className)
    .attrs({ role: 'list', 'aria-label': options.label ?? 'Timeline' })
    .children(
      options.items.map((item: TimelineItem<M, View.Input<M, R>>, index) => {
        const last = index === options.items.length - 1;
        const withIcon = item.icon !== undefined;
        const label = [item.title, item.date, item.description].filter(Boolean).join(', ');
        return h.div
          .key(String(index))
          .class(stylex.props(timelineStyles.item).className)
          .attrs({ role: 'listitem', 'aria-label': label })
          .children(
            h.div.class(stylex.props(timelineStyles.rail).className).children(
              h.div
                .class(
                  stylex.props(
                    timelineStyles.marker,
                    withIcon ? timelineStyles.markerIcon : markerStyle[item.variant ?? 'default'],
                  ).className,
                )
                .attrs({ 'aria-hidden': 'true' })
                .children(
                  withIcon &&
                    h.span.class(stylex.props(timelineStyles.icon).className).children(item.icon),
                ),
              !last &&
                h.div
                  .class(stylex.props(timelineStyles.connector).className)
                  .attrs({ 'aria-hidden': 'true' }),
            ),
            h.div
              .class(
                stylex.props(timelineStyles.content, last ? timelineStyles.lastContent : null)
                  .className,
              )
              .children(
                h.div
                  .class(stylex.props(timelineStyles.heading).className)
                  .children(
                    h.p.class(stylex.props(timelineStyles.title).className).children(item.title),
                    item.date !== undefined &&
                      h.span.class(stylex.props(timelineStyles.date).className).children(item.date),
                  ),
                item.description !== undefined &&
                  h.p
                    .class(stylex.props(timelineStyles.description).className)
                    .children(item.description),
              ),
          );
      }),
    );
}
