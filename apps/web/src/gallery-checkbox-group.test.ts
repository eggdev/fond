import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryChecks } from '@/src/gallery-checks';

const Root = Html.component({
  name: 'CheckboxGroupTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryChecks(h)['checkbox-group'](),
});
const apple = HtmlLocator.role('checkbox', { name: 'Apple' });

test('web checkbox group fills the row it selects with a layer that assistive tech skips', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(Root, {});
        // A selected row draws one more child, the fill, ahead of its square and input.
        const parts = () => play.root.get(apple).parent?.children?.length;
        const resting = parts();
        yield* play.click(apple);
        expect(parts()).toBe((resting ?? 0) + 1);
        const first = play.root.get(apple).parent?.children?.[0];
        expect(first?.tag === 'span' && first.attrs?.['aria-hidden']).toBe('true');
        expect(first?.children).toHaveLength(0);
        yield* play.click(apple);
        expect(parts()).toBe(resting);
      }).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
    ),
  );
});
