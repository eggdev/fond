import { carouselLabels } from '@repo/design-system/ui/carousel-options';
import type {
  CarouselButtonOptions,
  CarouselOptions,
  CarouselParts,
} from '@repo/design-system/ui/carousel-options';
import * as CarouselState from '@repo/design-system/ui/carousel-state';
import { carousel as carouselStyles } from '@repo/design-system/ui/styles/carousel';
import { button as uiButton } from '@repo/design-system/ui/web/button';
import { icon } from '@repo/design-system/ui/web/icon';
import { carouselInteraction } from '@repo/design-system/ui/web/internal/carousel-interaction';
import { a11y } from '@repo/design-system/ui/web/internal/visually-hidden';
import * as stylex from '@stylexjs/stylex';
import type { View } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { ChevronLeft, ChevronRight } from 'lucide';

type Div<M> = ReturnType<Html.H<M>['div']['attr']>;
type Parts<M> = CarouselParts<Div<M>>;

const Control = Html.component(CarouselState.carouselSpec).make({
  ...CarouselState.carouselBehavior,
  parts: (p, model) => ({
    scene: CarouselState.carouselPresentation(p.props, model),
    viewport: p.part('div', (b, args: Parameters<typeof carouselInteraction>[0]) =>
      b.onMount(carouselInteraction(args)),
    ),
    previous: p.part('button', (b) => b.on('click', CarouselState.carouselMessage.Previous())),
    next: p.part('button', (b) => b.on('click', CarouselState.carouselMessage.Next())),
  }),
});

/** `<Carousel>`: a region of slides moved by buttons, the arrow keys and a drag. */
export function carousel<M, R = never>(
  h: Html.H<M>,
  options: CarouselOptions<M, Parts<M>, ReadonlyArray<View.Content<M, R>>>,
) {
  const labels = { ...carouselLabels, ...options.labels };
  return Control(h, {
    ...CarouselState.carouselBindings(options),
    view: ({ scene, viewport, previous, next }) => {
      const { vertical } = scene;
      const button = (
        part: typeof previous,
        side: 'previous' | 'next',
        { className, variant = 'secondary', size = 'icon' }: CarouselButtonOptions = {},
      ) => {
        const enabled = side === 'previous' ? scene.canPrevious : scene.canNext;
        return h.div
          .class(stylex.props(carouselStyles.control, carouselStyles[side]).className, className)
          .children(
            part(uiButton(h, { variant, size, disabled: !enabled }))
              .attr('type', 'button')
              .children(
                icon(h, { icon: side === 'previous' ? ChevronLeft : ChevronRight, size: 16 }),
                h.span.class(stylex.props(a11y.hidden).className).children(labels[side]),
              ),
          );
      };
      const parts: Parts<M> = {
        content: (o = {}) =>
          h.div
            .class(
              stylex.props(
                carouselStyles.content,
                vertical && carouselStyles.contentVertical,
                scene.dragging && carouselStyles.dragging,
              ).className,
              o.className,
            )
            .style({
              transform: `translate3d(${vertical ? `0px, ${scene.offset}px` : `${scene.offset}px, 0px`}, 0px)`,
            })
            .forward((inner) =>
              viewport(
                h.div.class(
                  stylex.props(carouselStyles.viewport, vertical && carouselStyles.viewportVertical)
                    .className,
                ),
                { vertical, draggable: options.draggable ?? true },
              ).children(inner),
            ),
        item: (o = {}) =>
          h.div
            .attrs({ role: 'group', 'aria-roledescription': labels.slide })
            .class(
              stylex.props(carouselStyles.item, vertical && carouselStyles.itemVertical).className,
              o.className,
            ),
        previous: (o) => button(previous, 'previous', o),
        next: (o) => button(next, 'next', o),
      };
      return h.div
        .class(stylex.props(carouselStyles.root).className, options.className)
        .attrs({
          role: 'region',
          'aria-roledescription': labels.carousel,
          'aria-label': options.label,
        })
        .children(...options.view(parts));
    },
  });
}
