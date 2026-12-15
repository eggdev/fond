import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type {
  IxLogoMarqueeItemOption,
  IxLogoMarqueeOptions,
} from '@repo/design-system/ui/ix-logo-marquee-options';
import * as IxLogoMarqueeState from '@repo/design-system/ui/ix-logo-marquee-state';
import { ixLogoMarquee as ixLogoMarqueeStyles } from '@repo/design-system/ui/native/styles/ix-logo-marquee';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { View } from 'effect/ui';

const IxLogoMarqueeControl = Native.component({
  ...IxLogoMarqueeState.ixLogoMarqueeSpec,
  reads: Theme.nativeThemeReads,
}).make({
  init: () => ({ copies: 2, held: false }),
  update: {
    MeasuredCopies: ($, { copies }) => ($.model.copies === copies ? $.model : $.evolve({ copies })),
    HeldChanged: ($, { held }) => ($.model.held === held ? $.model : $.evolve({ held })),
    Selected: ($, { id }) => $.emit(IxLogoMarqueeState.ixLogoMarqueeEvents.Selected({ id })),
  },
  parts: (p, model) => ({
    copies: model.copies,
    held: model.held,
    select: p.part('view', (view, id: string) =>
      Pressable({ view }, { onPress: IxLogoMarqueeState.ixLogoMarqueeMessage.Selected({ id }) }),
    ),
  }),
});

/** A looping row of logos that pauses cleanly on interaction or reduced motion. */
export function ixLogoMarquee<M, R = never>(
  h: ThemedH<M>,
  options: IxLogoMarqueeOptions<M, Exclude<View.Content<M, R>, View.Text>>,
) {
  const reduced = h.reads.theme.reducedMotion === true;
  const label = options.label ?? 'Logos';
  const gap = options.gap ?? 40;
  const paused = options.paused ?? false;
  const direction = options.direction ?? 'left';
  const { items, mark, onSelect } = options;
  const byId = new Map(items.map((item) => [item.id, item]));
  const styles = ixLogoMarqueeStyles(h.reads.theme);

  return IxLogoMarqueeControl(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      speed: options.speed ?? 44,
      direction,
      gap,
      paused,
      reduced,
    },
    onEmit: {
      Selected: ({ id }) => {
        const found = byId.get(id);
        return found === undefined ? undefined : onSelect?.(found);
      },
    },
    view: (parts) => {
      const renderFace = (item: IxLogoMarqueeItemOption) => {
        const drawn = mark === undefined ? null : (mark(item) ?? null);
        return drawn ?? h.text.style(styles.faceLabel.text).children(item.label);
      };

      const renderItem = (item: IxLogoMarqueeItemOption) => {
        if (onSelect !== undefined && item.href === undefined) {
          return parts
            .select(h.view.key(item.id), item.id)
            .style(styles.face.view)
            .prop('accessible', true)
            .prop('accessibilityRole', 'button')
            .prop('accessibilityLabel', item.label)
            .children(renderFace(item));
        }
        return h.view
          .key(item.id)
          .style(styles.face.view)
          .prop('accessible', true)
          .prop('accessibilityRole', item.href === undefined ? 'text' : 'link')
          .prop('accessibilityLabel', item.label)
          .children(renderFace(item));
      };

      const root = h.view
        .style(styles.root.view)
        .prop('accessibilityLabel', label)
        .prop('accessibilityState', { busy: !paused && !reduced && !parts.held });
      const withClass = options.className ? root.prop('className', options.className) : root;

      return withClass.children(
        h.scroll
          .horizontal()
          .style(styles.viewport.view)
          .prop('showsHorizontalScrollIndicator', false)
          .children(
            h.view
              .style({
                ...styles.track.view,
                gap,
                flexDirection: direction === 'right' ? 'row-reverse' : 'row',
              })
              .children(items.map(renderItem)),
          ),
      );
    },
  });
}
