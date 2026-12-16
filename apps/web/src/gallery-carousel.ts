import { button } from '@repo/design-system/ui/web/button';
import * as WebCard from '@repo/design-system/ui/web/card';
import { carousel } from '@repo/design-system/ui/web/carousel';
import * as stylex from '@stylexjs/stylex';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';

import { demo } from '@/src/gallery-carousel-styles';

const Message = UiSchema.TaggedEnum({
  Selected: { index: Schema.Number },
  GoTo: { index: Schema.Number },
});
const letters = ['A', 'B', 'C'];
const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | undefined>) =>
  stylex.props(...styles).className;

const slideCard = <M>(h: Html.H<M>, text: string, shape: typeof demo.short | typeof demo.square) =>
  h.div
    .class(css(demo.slide))
    .children(
      WebCard.card(h).children(
        WebCard.cardContent(h, { className: css(demo.cardBody, shape) }).children(
          h.span.class(css(demo.letter)).children(text),
        ),
      ),
    );

const Demo = Html.component({
  name: 'CarouselGallery',
  model: Schema.Struct({ current: Schema.Number }),
  message: Message,
}).make({
  init: () => ({ current: 0 }),
  update: {
    Selected: ($, { index }) => $.evolve({ current: index }),
    GoTo: ($, { index }) => $.evolve({ current: index }),
  },
  view: (h, model) =>
    h.div.class(css(demo.stack)).children(
      // A controlled carousel: the demo holds the selected slide, dims the others and moves it.
      h.div.class(css(demo.frame, demo.column)).children(
        carousel(h, {
          key: 'carousel-api',
          count: letters.length,
          index: model.current,
          onSelect: ({ index }) => Message.Selected({ index }),
          view: (c) => [
            c.content().children(
              letters.map((n, index) =>
                c
                  .item()
                  .key(`aslide-${n}`)
                  .style({ opacity: index === model.current ? '1' : '0.4' })
                  .children(slideCard(h, n, demo.short)),
              ),
            ),
            c.previous(),
            c.next(),
          ],
        }),
        h.p.class(css(demo.note)).children(`Slide ${model.current + 1} of ${letters.length}`),
        h.div.class(css(demo.row)).children(
          button(h, {
            variant: 'outline',
            size: 'sm',
            label: 'Go to last',
            onPress: Message.GoTo({ index: letters.length - 1 }),
          }),
          button(h, {
            variant: 'outline',
            size: 'sm',
            label: 'Go to first',
            onPress: Message.GoTo({ index: 0 }),
          }),
        ),
      ),
      carousel(h, {
        key: 'carousel-no-drag',
        className: css(demo.frame),
        count: 3,
        draggable: false,
        view: (c) => [
          c.content().children(
            ['X', 'Y', 'Z'].map((n) =>
              c
                .item()
                .key(`xslide-${n}`)
                .children(slideCard(h, n, demo.short)),
            ),
          ),
          c.previous(),
          c.next(),
        ],
      }),
      carousel(h, {
        key: 'carousel-basic',
        className: css(demo.frame),
        count: 5,
        view: (c) => [
          c.content().children(
            [1, 2, 3, 4, 5].map((n) =>
              c
                .item()
                .key(`slide-${n}`)
                .children(slideCard(h, `${n}`, demo.square)),
            ),
          ),
          c.previous(),
          c.next(),
        ],
      }),
      carousel(h, {
        key: 'carousel-vertical',
        orientation: 'vertical',
        className: css(demo.frame),
        count: 3,
        view: (c) => [
          c
            .content()
            .style({ height: '200px' })
            .children(
              [1, 2, 3].map((n) =>
                c
                  .item()
                  .key(`vslide-${n}`)
                  .style({ flexBasis: '50%' })
                  .children(h.div.class(css(demo.tile)).children(`Slide ${n}`)),
              ),
            ),
          c.previous(),
          c.next(),
        ],
      }),
    ),
});

export function galleryCarousel<M>(h: Html.H<M>) {
  return { carousel: () => Demo(h, { key: 'gallery-carousel' }) };
}
