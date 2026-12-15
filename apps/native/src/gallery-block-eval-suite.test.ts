import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockEvalSuite } from '@/src/gallery-block-eval-suite';

const Inner = Native.component({
  name: 'NativeEvalSuiteInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockEvalSuite(h)['block-eval-suite'](),
});

const Root = Native.component({
  name: 'NativeEvalSuiteTest',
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

test('native eval suite starts and stops a run', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Booking assistant');
      expect(play.root.text()).toContain('Not run yet');

      yield* play.fire(labelled('Run suite'), 'press');
      expect(play.root.text()).toContain('Stop');

      yield* play.fire(labelled('Stop'), 'press');
      expect(play.root.text()).toContain('Run again');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
