import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockMediaPlayer } from '@/src/gallery-block-media-player';

const Inner = Native.component({
  name: 'NativeMediaPlayerInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockMediaPlayer(h)['block-media-player'](),
});

const Root = Native.component({
  name: 'NativeMediaPlayerTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => Inner(h, {}) }),
});

const labelled = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root).filter((n) => String(n.props?.['accessibilityLabel']).startsWith(label)),
  );

test('native media player toggles playback, skips, picks track, and mutes', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Fernhill radio');
      expect(play.root.text()).toContain('Morning light over Harbour Street');

      yield* play.fire(labelled('Play'), 'press');
      expect(play.root.text()).toContain('▶');

      yield* play.fire(labelled('Next track'), 'press');
      expect(play.root.text()).toContain('Slow tide');

      yield* play.fire(labelled('Mute'), 'press');
      yield* play.fire(labelled('Breathing with the rain'), 'press');
      expect(play.root.text()).toContain('Calm corner');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
