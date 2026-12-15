import { expect, test } from 'bun:test';

import { slider } from '@repo/design-system/ui/web/slider';
import { Effect, Layer, Schema } from 'effect';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

const root = (thumbs?: number) =>
  Html.component({ name: 'SliderThumbsTest', model: Schema.Null, message: Schema.Never }).make({
    init: () => null,
    update: {},
    view: (h) =>
      slider(h, {
        key: 'range',
        defaultValue: [20, 60],
        attrs: { 'aria-label': 'Range' },
        ...(thumbs === undefined ? {} : { thumbs }),
      }),
  });
const thumbCount = (thumbs?: number) =>
  Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(root(thumbs), {});
        return HtmlLocator.role('slider').all(play.root.container).length;
      }).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
    ),
  );

test('web slider draws one thumb unless `thumbs` asks for more, as the source does', async () => {
  expect(await thumbCount()).toBe(1);
  expect(await thumbCount(2)).toBe(2);
  expect(await thumbCount(5)).toBe(2);
});

test('web range slider sends Home to its first value and End to its last, whichever thumb is focused', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(root(2), {});
        const thumb = HtmlLocator.role('slider', { name: 'Range Minimum' });
        const values = () =>
          HtmlLocator.role('slider')
            .all(play.root.container)
            .map((node) => node.attrs?.['aria-valuenow']);
        expect(values()).toEqual(['20', '60']);
        yield* play.focus(thumb);
        yield* play.press('End');
        expect(values()).toEqual(['20', '100']);
        yield* play.press('Home');
        expect(values()).toEqual(['0', '100']);
      }).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
    ),
  );
});
