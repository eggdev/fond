import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockDocumentExtract } from '@/src/gallery-block-document-extract';

const Inner = Native.component({
  name: 'NativeDocumentExtractInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockDocumentExtract(h)['block-document-extract'](),
});

const Root = Native.component({
  name: 'NativeDocumentExtractTest',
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

test('native document extract adjusts zoom, starts/stops extraction, and views schema', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('brackenwood-invoice-2291.pdf');
      expect(play.root.text()).toContain('169%');

      yield* play.fire(labelled('Zoom out'), 'press');
      expect(play.root.text()).toContain('150%');

      yield* play.fire(labelled('Fit'), 'press');
      expect(play.root.text()).toContain('169%');

      yield* play.fire(labelled('Extract fields from brackenwood-invoice-2291.pdf'), 'press');
      expect(play.root.text()).toContain('Stop');

      yield* play.fire(labelled('Stop reading the page'), 'press');
      expect(play.root.text()).toContain('Extract again');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
