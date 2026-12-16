import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { gallerySamples } from '@/src/gallery-samples';

const Message = UiSchema.TaggedEnum({ Pressed: {}, Set: { value: Schema.Boolean } });
const Root = Html.component({
  name: 'ToggleGalleryTest',
  model: Schema.Struct({ pressed: Schema.Boolean }),
  message: Message,
}).make({
  init: () => ({ pressed: false }),
  update: {
    Pressed: ($) => $,
    Set: ($, { value }) => $.evolve({ pressed: value }),
  },
  view: (h, model) =>
    gallerySamples(h, Message.Pressed(), model.pressed, (value) => Message.Set({ value })).toggle(),
});

test('web controlled toggle keeps its visible text inside its accessible name as it flips', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(Root, {});
        const off = HtmlLocator.role('button', { name: 'Toggle Controlled: off' });
        expect(play.root.get(off).attrs?.['aria-pressed']).toBe('false');
        expect(play.root.text()).toContain('Controlled: off');
        yield* play.click(off);
        const on = HtmlLocator.role('button', { name: 'Toggle Controlled: on' });
        expect(play.root.get(on).attrs?.['aria-pressed']).toBe('true');
        expect(play.root.text()).toContain('Controlled: on');
      }).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
    ),
  );
});
