import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryDisclosures } from '@/src/gallery-disclosures';

const Page = Native.component({
  name: 'AccordionMetaPage',
  model: Schema.Null,
  message: Schema.Never,
  reads: Theme.nativeThemeReads,
}).make({ init: () => null, update: {}, view: (h) => galleryDisclosures(h).accordion() });
const Root = Native.component({
  name: 'AccordionMetaRoot',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => Page(h, {}) }),
});

test('native accordion reads a trigger meta as its value and draws it on one line', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      yield* TestHost.settle;
      const trigger = Locator.elements(play.root.container).find(
        (el) =>
          (el.props?.['accessibilityValue'] as { text?: string } | undefined)?.text === '12 files',
      );
      expect(trigger).toBeDefined();
      const note = Locator.all(play.root.container, Locator.text('12 files'))[0];
      expect(note?.props?.['numberOfLines']).toBe(1);
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
