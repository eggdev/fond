import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { TestClock } from 'effect/testing';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockPriorityBadges } from '@/src/gallery-block-priority-badges';

const Inner = Native.component({
  name: 'NativePriorityBadgesInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockPriorityBadges(h)['block-priority-badges'](),
});

const Root = Native.component({
  name: 'NativePriorityBadgesTest',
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

const run = (body: Effect.Effect<void, unknown, never>) => Effect.runPromise(body);
const layers = Layer.mergeAll(TestHost.layer(), TestClock.layer(), TestDevice.layer('ios'));

test('native priority badges lists the four levels, most pressing first', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.get(labelled('Priorities'))?.props?.['accessibilityRole']).toBe('list');
      expect(play.root.text()).toBe('UrgentHighMediumLow');
    }).pipe(Effect.scoped, Effect.provide(layers)),
  ));
