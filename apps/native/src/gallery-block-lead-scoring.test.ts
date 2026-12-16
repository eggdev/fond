import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { TestClock } from 'effect/testing';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockLeadScoring } from '@/src/gallery-block-lead-scoring';

const Inner = Native.component({
  name: 'NativeLeadScoringInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockLeadScoring(h)['block-lead-scoring'](),
});

const Root = Native.component({
  name: 'NativeLeadScoringTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => Inner(h, {}) }),
});

/** The first element with this label: the live block's, above the loading, error and empty ones. */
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

test('native lead scoring opens a lead, rescores and sends it to the sales tool', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('7 leads, 3 strong fits');
      expect(play.root.text()).toContain('Pricing page twice');

      yield* play.fire(live('Tobias Grant'), 'press');
      expect(play.root.text()).toContain('Demo booked');
      yield* play.fire(live('Send Tobias Grant to Pipeway'), 'press');
      yield* wait(900);
      expect(play.root.text()).toContain('Sent to Pipeway');

      yield* play.fire(live('Rescore the leads'), 'press');
      expect(play.root.text()).toContain('Rescoring 7 leads');
      yield* wait(330 * 8);
      expect(play.root.text()).toContain('7 leads,');
    }).pipe(Effect.scoped, Effect.provide(layer)),
  );
});

test('native lead scoring shows its loading, error and empty states, and retries', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.get(live('Loading the leads'))).toBeDefined();
      expect(play.root.text()).toContain('The leads did not load.');
      expect(play.root.text()).toContain('No new leads');
      yield* play.fire(live('Try again'), 'press');
      yield* wait(600);
      expect(play.root.text()).not.toContain('The leads did not load.');
    }).pipe(Effect.scoped, Effect.provide(layer)),
  );
});
