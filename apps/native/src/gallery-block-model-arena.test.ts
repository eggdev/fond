import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { TestClock } from 'effect/testing';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockModelArena } from '@/src/gallery-block-model-arena';

const Inner = Native.component({
  name: 'NativeModelArenaInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockModelArena(h)['block-model-arena'](),
});
const Root = Native.component({
  name: 'NativeModelArenaTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => Inner(h, {}) }),
});

/** The first element with this label: the live arena's, above the loading, error and empty ones. */
const live = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root)
      .filter((n) => String(n.props?.['accessibilityLabel']).startsWith(label))
      .slice(0, 1),
  );

const layer = Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'), TestClock.layer());
const wait = (ms: number) =>
  Effect.gen(function* () {
    yield* TestClock.adjust(`${ms} millis`);
    yield* TestHost.settle;
  });

test('native model arena streams both answers, takes a vote and starts the next round', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Model arena');
      expect(play.root.text()).toContain('Prompt');
      expect(play.root.text()).toContain('Hidden model');

      yield* play.fire(live('Run'), 'press');
      expect(play.root.text()).toContain('Thinking');
      yield* wait(6000);
      expect(play.root.text()).toContain('Done');
      expect(play.root.text()).toContain('Friday at 9:20');

      yield* play.fire(live('Pick A'), 'press');
      expect(play.root.text()).toContain('Saving your vote');
      expect(play.root.text()).not.toContain('You picked Juniper 3.');
      expect(play.root.get(live('Call a tie')).props?.['accessibilityState']).toMatchObject({
        disabled: true,
      });
      expect(play.root.get(live('Pick B')).props?.['accessibilityState']).toMatchObject({
        disabled: true,
      });
      yield* wait(400);
      expect(play.root.text()).toContain('You picked Juniper 3.');
      expect(play.root.text()).toContain('1,296');
      yield* play.fire(live('Start next round'), 'press');
      expect(play.root.text()).toContain('Run a prompt to see this answer.');
    }).pipe(Effect.scoped, Effect.provide(layer)),
  );
});

test('native model arena shows its loading, error and empty leaderboards, and retries', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.get(live('Loading the leaderboard'))).toBeDefined();
      expect(play.root.text()).toContain('The leaderboard did not load.');
      expect(play.root.text()).toContain('No votes yet');
      yield* play.fire(live('Try again'), 'press');
      yield* wait(600);
      expect(play.root.text()).not.toContain('The leaderboard did not load.');
    }).pipe(Effect.scoped, Effect.provide(layer)),
  );
});
