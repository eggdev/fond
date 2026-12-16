import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { TestClock } from 'effect/testing';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockTeamDirectory } from '@/src/gallery-block-team-directory';

const Inner = Native.component({
  name: 'NativeTeamDirectoryInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockTeamDirectory(h)['block-team-directory'](),
});

const Root = Native.component({
  name: 'NativeTeamDirectoryTest',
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

test('native team directory filters by group and search and copies email', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Directory 12 people');
      expect(play.root.text()).toContain('Rewriting the post-surgery knee protocol');

      yield* play.fire(labelled('Operations 2'), 'press');
      expect(play.root.text()).toContain('Room usage review for spring');

      yield* play.fire(labelled('Search people'), 'input', { value: 'Elif' });
      expect(play.root.text()).toContain('Closing October invoices');

      yield* play.fire(labelled("Copy Elif Demir's email"), 'press');
      expect(play.root.text()).toContain('Copied');
      yield* TestClock.adjust('1600 millis');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Copy');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer(), TestDevice.layer('ios'))),
    ),
  );
});
