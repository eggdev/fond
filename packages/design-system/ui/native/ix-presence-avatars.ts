import { Image, Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type { IxPresenceAvatarsOptions } from '@repo/design-system/ui/ix-presence-avatars-options';
import * as IxPresenceAvatarsState from '@repo/design-system/ui/ix-presence-avatars-state';
import { ixPresenceAvatars as ixPresenceAvatarsStyles } from '@repo/design-system/ui/native/styles/ix-presence-avatars';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const IxPresenceAvatarsControl = Native.component(
  IxPresenceAvatarsState.ixPresenceAvatarsSpec,
).make({
  init: () => ({ loaded: [], failed: [] }),
  update: {
    Loaded: ($, { id }) =>
      $.model.loaded.includes(id) ? $ : $.evolve({ loaded: [...$.model.loaded, id] }),
    Failed: ($, { id }) =>
      $.model.failed.includes(id) ? $ : $.evolve({ failed: [...$.model.failed, id] }),
    PressedOverflow: ($) => {
      const layout = IxPresenceAvatarsState.computePresenceLayout({
        people: $.props.people,
        max: $.props.max,
        size: $.props.size,
        overlap: $.props.overlap,
      });
      return $.emit(
        IxPresenceAvatarsState.ixPresenceAvatarsEvents.OverflowSelect({
          ids: layout.hidden.map((person) => person.id),
        }),
      );
    },
  },
  parts: (p, model) => ({
    loaded: model.loaded,
    failed: model.failed,
    image: p.part((img, id: string) =>
      img
        .on('load', IxPresenceAvatarsState.ixPresenceAvatarsMessage.Loaded({ id }))
        .on('error', IxPresenceAvatarsState.ixPresenceAvatarsMessage.Failed({ id })),
    ),
    overflowButton: p.part('view', (view, label: string) =>
      Pressable(
        { view },
        { onPress: IxPresenceAvatarsState.ixPresenceAvatarsMessage.PressedOverflow() },
      )
        .prop('accessible', true)
        .prop('accessibilityRole', 'button')
        .prop('accessibilityLabel', label),
    ),
  }),
});

export function ixPresenceAvatars<M>(h: ThemedH<M>, options: IxPresenceAvatarsOptions<M>) {
  const max = options.max ?? 5;
  const size = options.size ?? 28;
  const overlap = options.overlap ?? 9;
  const label = options.label ?? 'People here';
  const selectable = options.onOverflowSelect !== undefined;
  const layout = IxPresenceAvatarsState.computePresenceLayout({
    people: options.people,
    max,
    size,
    overlap,
  });
  const styles = ixPresenceAvatarsStyles(h.reads.theme);

  return IxPresenceAvatarsControl(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      people: options.people.map((person) => ({
        id: person.id,
        name: person.name,
        ...(person.src === undefined ? {} : { src: person.src }),
      })),
      max,
      size,
      overlap,
      label,
      selectable,
    },
    onEmit: {
      OverflowSelect: ({ ids }) =>
        options.onOverflowSelect?.(options.people.filter((person) => ids.includes(person.id))),
    },
    view: (parts) => {
      const overflowChip = () => {
        if (layout.overflow <= 0) {
          return null;
        }
        const chipStyle = {
          ...styles.chip.view,
          width: layout.chipWidth,
          height: size,
          left: layout.visible.length * layout.step,
          zIndex: 0,
        };
        if (selectable) {
          return parts
            .overflowButton(h.view, `Show ${layout.overflow} more`)
            .key('overflow')
            .style(chipStyle)
            .children(h.text.style(styles.chipText.text).children(layout.overflowText));
        }
        return h.view
          .key('overflow')
          .prop('accessibilityElementsHidden', true)
          .style(chipStyle)
          .children(h.text.style(styles.chipText.text).children(layout.overflowText));
      };

      return h.view
        .prop('accessibilityLabel', label)
        .style(styles.root.view)
        .children(
          h.view
            .key('rail')
            .style({ ...styles.rail.view, width: layout.railWidth, height: size })
            .children(
              layout.visible.map((person, index) => {
                const loaded = parts.loaded.includes(person.id);
                const failed = parts.failed.includes(person.id);
                return h.view
                  .key(person.id)
                  .prop('accessibilityElementsHidden', true)
                  .style({
                    ...styles.tile.view,
                    width: size,
                    height: size,
                    left: index * layout.step,
                    zIndex: layout.slots - index,
                  })
                  .children(
                    h.view.style(styles.well.view).children(
                      h.text
                        .style({
                          ...styles.initials.text,
                          fontSize: Math.round(size * 0.34),
                        })
                        .children(IxPresenceAvatarsState.presenceInitials(person.name)),
                      person.src !== undefined &&
                        person.src !== '' &&
                        !failed &&
                        parts
                          .image(Image(h, { source: person.src, resizeMode: 'cover' }), person.id)
                          .style({
                            ...styles.image.view,
                            opacity: loaded ? 1 : 0,
                          }),
                    ),
                  );
              }),
              overflowChip(),
            ),
          h.text
            .key('status')
            .prop('accessibilityLiveRegion', 'polite')
            .style({ opacity: 0, height: 0 })
            .children(layout.summary),
        );
    },
  });
}
