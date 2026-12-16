import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockProjectOverview } from '@/src/gallery-block-project-overview';

const Inner = Native.component({
  name: 'NativeProjectOverviewInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockProjectOverview(h)['block-project-overview'](),
});

const Root = Native.component({
  name: 'NativeProjectOverviewTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => Inner(h, {}) }),
});

test('native project overview renders status counts', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('In Progress');
      expect(play.root.text()).toContain('8');
      expect(play.root.text()).toContain('In Review');
      expect(play.root.text()).toContain('3');
      expect(play.root.text()).toContain('Completed');
      expect(play.root.text()).toContain('24');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
