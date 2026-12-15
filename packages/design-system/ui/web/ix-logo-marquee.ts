import type {
  IxLogoMarqueeItemOption,
  IxLogoMarqueeOptions,
} from '@repo/design-system/ui/ix-logo-marquee-options';
import * as IxLogoMarqueeState from '@repo/design-system/ui/ix-logo-marquee-state';
import { ixLogoMarquee as ixLogoMarqueeStyles } from '@repo/design-system/ui/styles/ix-logo-marquee';
import * as IxLogoMarqueeLoop from '@repo/design-system/ui/web/internal/ix-logo-marquee-loop';
import { ixMediaWeb } from '@repo/design-system/ui/web/internal/ix-media.stylex';
import { a11y } from '@repo/design-system/ui/web/internal/visually-hidden';
import * as stylex from '@stylexjs/stylex';
import type { View } from 'effect/ui';
import { Html } from 'effect/ui/html';

const IxLogoMarqueeControl = Html.component(IxLogoMarqueeState.ixLogoMarqueeSpec).make({
  init: () => ({ copies: 4, held: false }),
  update: {
    MeasuredCopies: ($, { copies }) => ($.model.copies === copies ? $.model : $.evolve({ copies })),
    HeldChanged: ($, { held }) => ($.model.held === held ? $.model : $.evolve({ held })),
    Selected: ($, { id }) => $.emit(IxLogoMarqueeState.ixLogoMarqueeEvents.Selected({ id })),
  },
  parts: (p, model) => ({
    copies: model.copies,
    held: model.held,
    root: p.part('section', (section) => section.onMount(IxLogoMarqueeLoop.marqueeLoop(p.props))),
    select: p.part('button', (button, id: string) =>
      button.on('click', IxLogoMarqueeState.ixLogoMarqueeMessage.Selected({ id })),
    ),
  }),
});

/** A looping row of logos that eases to a stop on hover or focus. */
export function ixLogoMarquee<M, R = never>(
  h: Html.H<M>,
  options: IxLogoMarqueeOptions<M, View.Content<M, R>>,
) {
  const reduced = IxLogoMarqueeLoop.prefersReducedMotion();
  const label = options.label ?? 'Logos';
  const gap = options.gap ?? 40;
  const paused = options.paused ?? false;
  const direction = options.direction ?? 'left';
  const { items, mark, onSelect } = options;
  const byId = new Map(items.map((item) => [item.id, item]));
  const draw = (item: IxLogoMarqueeItemOption) =>
    mark === undefined ? null : (mark(item) ?? null);
  const faceClass = stylex.props(ixLogoMarqueeStyles.face, ixMediaWeb.marqueeFaceWeb).className;
  const hitClass = stylex.props(
    ixLogoMarqueeStyles.face,
    ixMediaWeb.marqueeFaceWeb,
    ixMediaWeb.marqueeHit,
  ).className;

  return IxLogoMarqueeControl(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: { speed: options.speed ?? 44, direction, gap, paused, reduced },
    onEmit: {
      Selected: ({ id }) => {
        const found = byId.get(id);
        return found === undefined ? undefined : onSelect?.(found);
      },
    },
    view: (parts) => {
      const groups = reduced ? 1 : parts.copies;
      const live = reduced ? 0 : 1;
      const faceContent = (item: IxLogoMarqueeItemOption) => {
        const drawn = draw(item);
        return drawn === null
          ? item.label
          : [
              h.span.attr('aria-hidden', 'true').children(drawn),
              h.span.class(stylex.props(a11y.hidden).className).children(item.label),
            ];
      };
      const renderLiveItem = (item: IxLogoMarqueeItemOption) => {
        if (item.href !== undefined) {
          return h.a.attr('href', item.href).class(hitClass).children(faceContent(item));
        }
        if (onSelect !== undefined) {
          return parts
            .select(h.button.attr('type', 'button').class(hitClass), item.id)
            .children(faceContent(item));
        }
        return h.span.class(faceClass).children(faceContent(item));
      };

      return parts
        .root(
          h.section
            .attrs({
              'aria-label': label,
              'data-paused': String(paused || parts.held || reduced),
              'data-direction': direction,
            })
            .class(
              stylex.props(ixLogoMarqueeStyles.root, ixMediaWeb.marqueeSection).className,
              options.className,
            ),
        )
        .children(
          h.div
            .attr('tabindex', reduced ? '0' : undefined)
            .class(stylex.props(ixLogoMarqueeStyles.viewport, ixMediaWeb.marqueeViewport).className)
            .style({ overflowX: reduced ? 'auto' : 'hidden' })
            .children(
              h.div
                .class(stylex.props(ixLogoMarqueeStyles.track, ixMediaWeb.marqueeTrack).className)
                .style({ gap: `${gap}px` })
                .children(
                  globalThis.Array.from({ length: groups }, (_, copy) =>
                    h.ul
                      .key(String(copy))
                      .attr('aria-hidden', copy === live ? undefined : 'true')
                      .class(
                        stylex.props(ixLogoMarqueeStyles.group, ixMediaWeb.marqueeList).className,
                      )
                      .style({ gap: `${gap}px` })
                      .children(
                        items.map((item) =>
                          h.li
                            .key(item.id)
                            .class(stylex.props(ixLogoMarqueeStyles.item).className)
                            .children(
                              copy === live
                                ? renderLiveItem(item)
                                : h.span.class(faceClass).children(draw(item) ?? item.label),
                            ),
                        ),
                      ),
                  ),
                ),
            ),
          h.div
            .attr('aria-hidden', 'true')
            .class(stylex.props(ixMediaWeb.marqueeFadeLeft).className),
          h.div
            .attr('aria-hidden', 'true')
            .class(stylex.props(ixMediaWeb.marqueeFadeRight).className),
        );
    },
  });
}
