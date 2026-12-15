import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryOverlays } from '@/src/gallery-overlays';
import { gallerySamples } from '@/src/gallery-samples';

const Pressed = UiSchema.TaggedEnum({ Pressed: {} });
const Samples = Native.component({
  name: 'SheetEmptySamples',
  model: Schema.Null,
  message: Pressed,
  reads: Theme.nativeThemeReads,
}).make({
  init: () => null,
  update: { Pressed: ($) => $.model },
  view: (h) =>
    h.view.children(
      galleryOverlays(h).sheet(),
      gallerySamples(h, Pressed.Pressed(), false, () => Pressed.Pressed())['empty-state'](),
    ),
});
const Root = Native.component({
  name: 'SheetEmptyRoot',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => Samples(h, {}) }),
});
const provide = Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios')));

test('native sheet in its pane draws in place without a modal, and empty states speak their tone', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      yield* TestHost.settle;
      const regions = Locator.elements(play.root.container)
        .map((el) => el.props?.['accessibilityLiveRegion'])
        .filter((region) => region === 'polite' || region === 'assertive');
      expect(regions).toContain('assertive');
      // The error state's border takes the error color; an empty one keeps the line.
      const border = (region: string) =>
        Locator.elements(play.root.container).find(
          (el) => el.props?.['accessibilityLiveRegion'] === region,
        )?.props?.['borderColor'];
      expect(border('assertive')).toBeDefined();
      expect(border('assertive')).not.toBe(border('polite'));
      expect(Locator.all(play.root.container, Locator.text('Files did not load'))).toHaveLength(1);
      const modals = () => Locator.elements(play.root.container).filter((el) => el.tag === 'modal');
      const before = modals().length;
      yield* play.fire(Locator.text('Open in pane'), 'press');
      yield* TestHost.settle;
      expect(Locator.all(play.root.container, Locator.text('Filters'))).toHaveLength(1);
      expect(modals().length).toBe(before);
    }).pipe(Effect.scoped, provide) as Effect.Effect<void, unknown, never>,
  );
});
