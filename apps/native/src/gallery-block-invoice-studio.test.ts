import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockInvoiceStudio } from '@/src/gallery-block-invoice-studio';

const Inner = Native.component({
  name: 'NativeInvoiceStudioInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockInvoiceStudio(h)['block-invoice-studio'](),
});

const Root = Native.component({
  name: 'NativeInvoiceStudioTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => Inner(h, {}) }),
});

const labelled = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root).filter((n) => n.props?.['accessibilityLabel'] === label),
  );

test('native invoice studio edits lines, changes tax rate, and saves draft', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Invoice FH-2026-118');
      expect(play.root.text()).toContain('All changes saved');
      expect(play.root.text()).toContain('$454.00');

      yield* play.fire(labelled('Quantity, line 1'), 'input', { value: '5' });
      expect(play.root.text()).toContain('Unsaved changes');
      expect(play.root.text()).toContain('$493.00');

      yield* play.fire(labelled('Tax rate 5%'), 'press');
      expect(play.root.text()).toContain('$517.65');

      yield* play.fire(labelled('Save draft'), 'press');
      expect(play.root.text()).toContain('All changes saved');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
