import { expect, test } from 'bun:test';

import { iconStack } from '@repo/design-system/ui/web/icon-stack';
import { Effect, Layer, Schema } from 'effect';
import { Html } from 'effect/ui/html';
import { HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

const Fixture = Html.component({
  name: 'IconStackFixture',
  model: Schema.Void,
  message: Schema.Never,
}).make({
  init: () => {},
  update: {},
  view: (h) => h.div.children(iconStack(h), iconStack(h, { icon: [['path', { d: 'M0 0' }]] })),
});

test('icon stack exposes its decorative layers and optional, non-interactive icon overlay', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(Fixture, {});
        yield* play.expect(Locator.attr('data-slot', 'icon-stack')).toExist();
        yield* play.expect(Locator.attr('data-slot', 'icon-stack-content')).toExist();
        yield* play.expect(Locator.attr('aria-hidden', 'true')).toExist();
        expect(
          Locator.elements(play.root.container).filter(
            (item) => item.attrs?.['data-slot'] === 'icon-stack-layer',
          ),
        ).toHaveLength(12);
      }),
    ).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
  );
});
