import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { TestClock } from 'effect/testing';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockAiSearchBar } from '@/src/gallery-block-ai-search-bar';

const Inner = Native.component({
  name: 'NativeSearchBarInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockAiSearchBar(h)['block-ai-search-bar'](),
});
const Root = Native.component({
  name: 'NativeSearchBarTest',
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

const field = Locator.make('Search field', (root) =>
  Locator.elements(root).filter(
    (n) => n.tag === 'input' && n.props?.['accessibilityLabel'] === 'Search Fernhill',
  ),
);

const provide = Layer.mergeAll(TestHost.layer(), TestClock.layer(), TestDevice.layer('ios'));

test('native search bar finds records as you type, asks for a cited answer and dismisses it', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Tap a row to open it');
      expect(play.root.text()).toContain('Recent');

      yield* play.fire(field, 'input', { value: 'mill lane' });
      expect(play.root.text()).toContain('Ask Fernhill about “mill lane”');
      expect(play.root.get(labelled('Patient: Noah Okafor'))).toBeDefined();

      yield* play.fire(labelled('Ask Fernhill about mill lane'), 'press');
      expect(play.root.text()).toContain('Asking Fernhill');
      yield* TestClock.adjust('6 seconds');
      yield* TestHost.settle;
      expect(play.root.text()).toMatch(/records? match/u);
      expect(play.root.text()).not.toContain('Asking Fernhill');
      expect(play.root.get(labelled('Record 1:'))).toBeDefined();

      yield* play.fire(labelled('Dismiss the answer'), 'press');
      expect(play.root.text()).not.toMatch(/records? match/u);
    }).pipe(Effect.scoped, Effect.provide(provide)),
  );
});

test('native search bar fills the box from a recent search and stops an answer with Stop', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      yield* play.fire(labelled('Recent search: Maya'), 'press');
      expect(play.root.get(labelled('Patient: Maya Lindqvist'))).toBeDefined();

      yield* play.fire(field, 'submit', {});
      expect(play.root.text()).toContain('Asking Fernhill');
      yield* TestClock.adjust('400 millis');
      yield* TestHost.settle;
      yield* play.fire(labelled('Stop the answer'), 'press');
      expect(play.root.text()).toContain('Answer stopped');

      yield* play.fire(labelled('Clear the search'), 'press');
      expect(play.root.text()).toContain('Tap a row to open it');
    }).pipe(Effect.scoped, Effect.provide(provide)),
  );
});
