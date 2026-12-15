import * as Native from '@effect/ui-native/Native';
import { button } from '@repo/design-system/ui/native/button';
import * as NativeCard from '@repo/design-system/ui/native/card';
import { carousel } from '@repo/design-system/ui/native/carousel';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

const Message = UiSchema.TaggedEnum({
  Selected: { index: Schema.Number },
  GoTo: { index: Schema.Number },
});
const letters = ['A', 'B', 'C'];
const frame = { width: '100%', maxWidth: 320, alignSelf: 'center' } as const;

const slideCard = <M>(h: ThemedH<M>, text: string, content: object) =>
  h.view.style({ padding: 4 }).children(
    NativeCard.card(h).children(
      NativeCard.cardContent(h)
        .style({ ...content, alignItems: 'center', justifyContent: 'center', padding: 24 })
        .children(
          h.text
            .style({ color: h.reads.theme.fg, fontSize: 36, fontWeight: '600', lineHeight: 40 })
            .children(text),
        ),
    ),
  );

const Demo = Native.component({
  name: 'CarouselGallery',
  reads: Theme.nativeThemeReads,
  model: Schema.Struct({ current: Schema.Number }),
  message: Message,
}).make({
  init: () => ({ current: 0 }),
  update: {
    Selected: ($, { index }) => $.evolve({ current: index }),
    GoTo: ($, { index }) => $.evolve({ current: index }),
  },
  view: (h, model) =>
    h.view.style({ gap: 48 }).children(
      // A controlled carousel: the demo holds the selected slide, dims the others and moves it.
      h.view.style({ ...frame, gap: 12 }).children(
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
                  .style({ opacity: index === model.current ? 1 : 0.4 })
                  .children(slideCard(h, n, { height: 80 })),
              ),
            ),
            c.previous(),
            c.next(),
          ],
        }),
        h.text
          .style({ color: h.reads.theme.fgMuted, fontSize: 14, lineHeight: 20 })
          .children(`Slide ${model.current + 1} of ${letters.length}`),
        h.view.style({ flexDirection: 'row', gap: 8 }).children(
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
      h.view.style(frame).children(
        carousel(h, {
          key: 'carousel-no-drag',
          count: 3,
          draggable: false,
          view: (c) => [
            c.content().children(
              ['X', 'Y', 'Z'].map((n) =>
                c
                  .item()
                  .key(`xslide-${n}`)
                  .children(slideCard(h, n, { height: 80 })),
              ),
            ),
            c.previous(),
            c.next(),
          ],
        }),
      ),
      h.view.style(frame).children(
        carousel(h, {
          key: 'carousel-basic',
          count: 5,
          view: (c) => [
            c.content().children(
              [1, 2, 3, 4, 5].map((n) =>
                c
                  .item()
                  .key(`slide-${n}`)
                  .children(slideCard(h, `${n}`, { aspectRatio: 1 })),
              ),
            ),
            c.previous(),
            c.next(),
          ],
        }),
      ),
      h.view.style(frame).children(
        carousel(h, {
          key: 'carousel-vertical',
          orientation: 'vertical',
          count: 3,
          view: (c) => [
            c
              .content()
              .style({ height: 200 })
              .children(
                [1, 2, 3].map((n) =>
                  c
                    .item()
                    .key(`vslide-${n}`)
                    .style({ flexBasis: '50%' })
                    .children(
                      h.view
                        .style({
                          flex: 1,
                          alignItems: 'center',
                          justifyContent: 'center',
                          borderRadius: 8,
                          borderWidth: 1,
                          borderColor: h.reads.theme.line,
                        })
                        .children(
                          h.text
                            .style({
                              color: h.reads.theme.fg,
                              fontSize: 24,
                              fontWeight: '600',
                              lineHeight: 32,
                            })
                            .children(`Slide ${n}`),
                        ),
                    ),
                ),
              ),
            c.previous(),
            c.next(),
          ],
        }),
      ),
    ),
});

export function galleryCarousel<M>(h: ThemedH<M>) {
  return { carousel: () => Demo(h, { key: 'gallery-carousel' }) };
}
