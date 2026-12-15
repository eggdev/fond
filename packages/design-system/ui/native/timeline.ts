import type * as Native from '@effect/ui-native/Native';
import { timeline as timelineStyles } from '@repo/design-system/ui/native/styles/timeline';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { TimelineItem, TimelineOptions } from '@repo/design-system/ui/timeline-options';

const variantStyle = {
  default: 'markerDefault',
  success: 'markerSuccess',
  warning: 'markerWarning',
  destructive: 'markerDestructive',
} as const;

export function timeline<M, R = never>(
  h: ThemedH<M>,
  options: TimelineOptions<M, Native.NoTextInput<M, R>>,
) {
  const s = timelineStyles(h.reads.theme);
  return h.view
    .style(s.root.view)
    .prop('accessibilityRole', 'list')
    .prop('accessibilityLabel', options.label ?? 'Timeline')
    .children(
      options.items.map((item: TimelineItem<M, Native.NoTextInput<M, R>>, index) => {
        const last = index === options.items.length - 1;
        const withIcon = item.icon !== undefined;
        const label = [item.title, item.date, item.description].filter(Boolean).join(', ');
        return h.view
          .key(String(index))
          .style(s.item.view)
          .prop('role', 'listitem')
          .prop('accessibilityLabel', label)
          .children(
            h.view.style(s.rail.view).children(
              h.view
                .style({
                  ...s.marker.view,
                  ...(withIcon
                    ? s.markerIcon.view
                    : s[variantStyle[item.variant ?? 'default']].view),
                })
                .prop('accessibilityElementsHidden', true)
                .children(
                  withIcon &&
                    h.view.style({}).prop('accessibilityElementsHidden', true).children(item.icon),
                ),
              !last && h.view.style(s.connector.view).prop('accessibilityElementsHidden', true),
            ),
            h.view
              .style({ ...s.content.view, ...(last ? s.lastContent.view : {}) })
              .children(
                h.view
                  .style(s.heading.view)
                  .children(
                    h.text.style(s.title.text).children(item.title),
                    item.date !== undefined && h.text.style(s.date.text).children(item.date),
                  ),
                item.description !== undefined &&
                  h.text.style(s.description.text).children(item.description),
              ),
          );
      }),
    );
}
