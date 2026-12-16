import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { TestClock } from 'effect/testing';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockAiSetupWizard } from '@/src/gallery-block-ai-setup-wizard';

const Inner = Native.component({
  name: 'NativeSetupWizardInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockAiSetupWizard(h)['block-ai-setup-wizard'](),
});
const Root = Native.component({
  name: 'NativeSetupWizardTest',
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

const provide = Layer.mergeAll(TestHost.layer(), TestClock.layer(), TestDevice.layer('ios'));

test('native setup wizard syncs a source, sets the behaviour, answers a test question and publishes', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('2 of 4 sources ready');

      yield* play.fire(labelled('Connect Practitioner profiles'), 'press');
      expect(play.root.text()).toContain('Syncing 0%');
      yield* TestClock.adjust('1400 millis');
      yield* TestHost.settle;
      expect(play.root.text()).toMatch(/Syncing (4\d|5\d)%/u);
      yield* TestClock.adjust('1500 millis');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('3 of 4 sources ready');

      yield* play.fire(labelled('Continue'), 'press');
      expect(play.root.text()).toContain('Balanced, warm, 2 guardrails');
      yield* play.fire(labelled('Careful.'), 'press');
      yield* play.fire(labelled('Brief tone'), 'press');
      expect(play.root.text()).toContain('Careful, brief, 2 guardrails');

      yield* play.fire(labelled('Continue'), 'press');
      expect(play.root.text()).toContain('Test it, then publish');
      yield* play.fire(labelled('What happens if I am late?'), 'press');
      expect(play.root.text()).toContain('Writing the answer');
      expect(play.root.text()).toContain('Checking two sources');
      yield* TestClock.adjust('3 seconds');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Your slot is held for 10 minutes.');
      expect(play.root.text()).not.toContain('Writing the answer');

      yield* play.fire(labelled('Publish'), 'press');
      expect(play.root.text()).toContain('Live');
      expect(play.root.text()).toContain('Patients can now ask it questions');
    }).pipe(Effect.scoped, Effect.provide(provide)),
  );
});

test('native setup wizard says which source is missing before it answers', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      yield* play.fire(labelled('Continue'), 'press');
      yield* play.fire(labelled('Continue'), 'press');
      yield* play.fire(labelled('Who can see me on Saturday mornings?'), 'press');
      yield* TestClock.adjust('3 seconds');
      yield* TestHost.settle;
      expect(play.root.text()).toContain(
        'I cannot answer that yet. Practitioner profiles is not connected.',
      );
      yield* play.fire(labelled('Back'), 'press');
      yield* play.fire(labelled('Back'), 'press');
      expect(play.root.text()).toContain('2 of 4 sources ready');
    }).pipe(Effect.scoped, Effect.provide(provide)),
  );
});
