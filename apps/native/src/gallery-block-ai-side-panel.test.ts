import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { TestClock } from 'effect/testing';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockAiSidePanel } from '@/src/gallery-block-ai-side-panel';

const Inner = Native.component({
  name: 'NativeSidePanelInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockAiSidePanel(h)['block-ai-side-panel'](),
});
const Root = Native.component({
  name: 'NativeSidePanelTest',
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

test('native side panel asks about a tapped paragraph, applies the edit it proposes and undoes it', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Late cancellation policy');

      yield* play.fire(labelled('Paragraph 3'), 'press');
      yield* play.fire(labelled('Ask about selection'), 'press');
      expect(play.root.text()).toContain('About: “If a visit is cancelled');

      yield* play.fire(labelled('Make the fee rule clearer'), 'press');
      expect(play.root.text()).toContain('Reading the page');
      yield* TestClock.adjust('3 seconds');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Here is a clearer fee rule.');
      expect(play.root.get(labelled('Proposed edit'))).toBeDefined();

      yield* play.fire(labelled('Apply the edit to paragraph 3'), 'press');
      expect(play.root.text()).toContain('Applied to the page.');
      expect(play.root.text()).toContain('the clinic charges a fee of half the price');

      yield* play.fire(labelled('Undo the edit to paragraph 3'), 'press');
      expect(play.root.text()).toContain('may at its own discretion');
    }).pipe(Effect.scoped, Effect.provide(provide)),
  );
});

test('native side panel stops a reply with Stop and keeps the words that had arrived', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      yield* play.fire(labelled('Summarise this page'), 'press');
      yield* TestClock.adjust('700 millis');
      yield* TestHost.settle;
      yield* play.fire(labelled('Stop the reply'), 'press');
      expect(play.root.text()).toContain('Stopped.');
      const stopped = play.root.text();
      yield* TestClock.adjust('5 seconds');
      yield* TestHost.settle;
      expect(play.root.text()).toBe(stopped);

      yield* play.fire(labelled('Close the assistant'), 'press');
      expect(play.root.text()).not.toContain('Fern reads only this page');
      expect(play.root.get(labelled('Ask Fern'))).toBeDefined();
    }).pipe(Effect.scoped, Effect.provide(provide)),
  );
});
