import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { TestClock } from 'effect/testing';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockReleaseReadiness } from '@/src/gallery-block-release-readiness';

const Inner = Native.component({
  name: 'NativeReleaseReadinessInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockReleaseReadiness(h)['block-release-readiness'](),
});

const Root = Native.component({
  name: 'NativeReleaseReadinessTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => Inner(h, {}) }),
});

const labelled = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root).filter((n) => String(n.props?.['accessibilityLabel']) === label),
  );

test('native release readiness completes checks, rolls out waves and resets', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Fernhill 4.2');
      expect(play.root.text()).toContain('2 checks left');

      yield* play.fire(labelled('Reminder texts read by two front desk leads'), 'press');
      yield* play.fire(labelled('Release notes ready for clinic managers'), 'press');
      expect(play.root.text()).toContain('Every check is done');

      yield* play.fire(labelled('Start release'), 'press');
      expect(play.root.text()).toContain('Rolling out to Pilot clinics');

      for (let i = 0; i < 4; i++) {
        yield* TestClock.adjust('1000 millis');
        yield* TestHost.settle;
      }
      expect(play.root.text()).toContain('Live in every clinic');

      yield* play.fire(labelled('Plan the next release'), 'press');
      expect(play.root.text()).toContain('4 checks left');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer(), TestDevice.layer('ios'))),
    ),
  );
});
