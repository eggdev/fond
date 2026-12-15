import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockFeatureVoting } from '@/src/gallery-block-feature-voting';

const Inner = Native.component({
  name: 'NativeFeatureVotingInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockFeatureVoting(h)['block-feature-voting'](),
});

const Root = Native.component({
  name: 'NativeFeatureVotingTest',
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

test('native feature voting votes, detects similar ideas, and posts anyway', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Ideas for Fernhill');
      expect(play.root.text()).toContain('You voted on 1 of 6 ideas.');

      yield* play.fire(labelled("Vote for Two-way sync with the clinic's own calendar"), 'press');
      expect(play.root.text()).toContain('You voted on 2 of 6 ideas.');

      yield* play.fire(labelled('Suggest an idea'), 'press');
      yield* play.fire(labelled('Your idea'), 'input', { value: 'calendar sync' });
      expect(play.root.text()).toContain('1 idea looks the same.');

      yield* play.fire(labelled('Post anyway'), 'press');
      expect(play.root.text()).toContain('Calendar sync');
      expect(play.root.text()).toContain('You voted on 3 of 7 ideas.');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
