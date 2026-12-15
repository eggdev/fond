import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockSearchResults } from '@/src/gallery-block-search-results';

const Inner = Native.component({
  name: 'NativeSearchResultsInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockSearchResults(h)['block-search-results'](),
});

const Root = Native.component({
  name: 'NativeSearchResultsTest',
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

test('native search results clears query, searches, and opens item', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Reminder texts: timing and wording');

      yield* play.fire(labelled('Clear search'), 'press');
      expect(play.root.text()).toContain('14');

      yield* play.fire(labelled('Search documents, people and files'), 'input', {
        value: 'refund',
      });
      expect(play.root.text()).toContain('Card refunds and deposits');

      yield* play.fire(labelled('Open'), 'press');
      expect(play.root.text()).toContain('Opened.');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
