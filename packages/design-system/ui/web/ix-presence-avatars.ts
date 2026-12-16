import type { IxPresenceAvatarsOptions } from '@repo/design-system/ui/ix-presence-avatars-options';
import * as IxPresenceAvatarsState from '@repo/design-system/ui/ix-presence-avatars-state';
import { ixPresenceAvatars as ixPresenceAvatarsStyles } from '@repo/design-system/ui/styles/ix-presence-avatars';
import { ixLiveWeb } from '@repo/design-system/ui/web/internal/ix-live.stylex';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';

const IxPresenceAvatarsControl = Html.component(IxPresenceAvatarsState.ixPresenceAvatarsSpec).make({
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
    image: p.part('img', (img, id: string) =>
      img
        .on('load', IxPresenceAvatarsState.ixPresenceAvatarsMessage.Loaded({ id }))
        .on('error', IxPresenceAvatarsState.ixPresenceAvatarsMessage.Failed({ id })),
    ),
    overflowButton: p.part('button', (button) =>
      button.on('click', IxPresenceAvatarsState.ixPresenceAvatarsMessage.PressedOverflow()),
    ),
  }),
});

export function ixPresenceAvatars<M>(h: Html.H<M>, options: IxPresenceAvatarsOptions<M>) {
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
          width: `${layout.chipWidth}px`,
          height: `${size}px`,
          left: `${layout.visible.length * layout.step}px`,
          zIndex: '0',
        };
        if (selectable) {
          return parts
            .overflowButton(
              h.button
                .key('overflow')
                .attrs({
                  type: 'button',
                  'aria-label': `Show ${layout.overflow} more`,
                })
                .class(
                  stylex.props(
                    ixPresenceAvatarsStyles.chip,
                    ixLiveWeb.interactive,
                    ixLiveWeb.avatarChipInteractive,
                  ).className,
                )
                .style(chipStyle),
            )
            .children(
              h.span
                .attr('aria-hidden', 'true')
                .class(stylex.props(ixPresenceAvatarsStyles.chipText, ixLiveWeb.tabular).className)
                .children(layout.overflowText),
            );
        }
        return h.span
          .key('overflow')
          .attr('aria-hidden', 'true')
          .class(stylex.props(ixPresenceAvatarsStyles.chip).className)
          .style(chipStyle)
          .children(
            h.span
              .class(stylex.props(ixPresenceAvatarsStyles.chipText, ixLiveWeb.tabular).className)
              .children(layout.overflowText),
          );
      };

      return h.div
        .attrs({ role: 'group', 'aria-label': label })
        .class(stylex.props(ixPresenceAvatarsStyles.root).className, options.className)
        .children(
          h.div
            .key('rail')
            .class(stylex.props(ixPresenceAvatarsStyles.rail).className)
            .style({ width: `${layout.railWidth}px`, height: `${size}px` })
            .children(
              layout.visible.map((person, index) => {
                const loaded = parts.loaded.includes(person.id);
                const failed = parts.failed.includes(person.id);
                return h.span
                  .key(person.id)
                  .attr('aria-hidden', 'true')
                  .class(stylex.props(ixPresenceAvatarsStyles.tile).className)
                  .style({
                    width: `${size}px`,
                    height: `${size}px`,
                    left: `${index * layout.step}px`,
                    zIndex: String(layout.slots - index),
                    fontSize: `${Math.round(size * 0.34)}px`,
                  })
                  .children(
                    h.span.class(stylex.props(ixPresenceAvatarsStyles.well).className).children(
                      h.span
                        .class(stylex.props(ixPresenceAvatarsStyles.initials).className)
                        .children(IxPresenceAvatarsState.presenceInitials(person.name)),
                      person.src &&
                        !failed &&
                        parts.image(
                          h.img
                            .key('img')
                            .attrs({
                              src: person.src,
                              alt: '',
                              width: String(size),
                              height: String(size),
                              decoding: 'async',
                            })
                            .class(
                              stylex.props(ixPresenceAvatarsStyles.image, ixLiveWeb.avatarImage)
                                .className,
                            )
                            .style({ opacity: loaded ? '1' : '0' }),
                          person.id,
                        ),
                    ),
                  );
              }),
              overflowChip(),
            ),
          h.ul
            .key('names')
            .class(stylex.props(ixLiveWeb.srOnly).className)
            .children(layout.ordered.map((person) => h.li.key(person.id).children(person.name))),
          h.span
            .key('status')
            .attrs({ role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true' })
            .class(stylex.props(ixLiveWeb.srOnly).className)
            .children(layout.summary),
        );
    },
  });
}
