import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockMediaPlayer } from '@/src/gallery-block-media-player';

const Demo = Html.component({
  name: 'BlockMediaPlayerTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockMediaPlayer(h)['block-media-player'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

const button = (name: string) => HtmlLocator.role('button', { name });

test('web media player toggles play, skips tracks, picks playlist item, and mutes', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Fernhill radio');
      expect(play.root.text()).toContain('Morning light over Harbour Street');

      yield* play.click(button('Play'));
      expect(play.root.text()).toContain('Playing Morning light over Harbour Street');

      yield* play.click(button('Next track'));
      expect(play.root.text()).toContain('Playing Slow tide');

      yield* play.click(button('Mute'));
      expect(play.root.text()).toContain('Slow tide');

      yield* play.click(button('Pause'));
      expect(play.root.text()).toContain('Paused, Slow tide');
    }),
  ));
