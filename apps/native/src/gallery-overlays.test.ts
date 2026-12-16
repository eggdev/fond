import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryOverlays } from '@/src/gallery-overlays';

const Samples = Native.component({
  name: 'OverlaySamples',
  model: Schema.Null,
  message: Schema.Never,
  reads: Theme.nativeThemeReads,
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    h.view.children(
      galleryOverlays(h).dialog(),
      galleryOverlays(h)['alert-dialog'](),
      galleryOverlays(h).sheet(),
    ),
});
const Root = Native.component({
  name: 'OverlayRoot',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => Samples(h, {}) }),
});

const labelled = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root).filter((node) => node.props?.['accessibilityLabel'] === label),
  );
const titled = (text: string) =>
  Locator.make(text, (root) =>
    Locator.elements(root).filter(
      (node) => node.props?.['accessibilityRole'] === 'header' && Locator.textOf(node) === text,
    ),
  );
const lineHeight = (node: { readonly props?: globalThis.Record<string, unknown> | undefined }) =>
  node.props?.['lineHeight'];

test('native alert and sheet titles keep the 28px text-lg line height, a dialog title 18px', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      yield* TestHost.settle;
      yield* play.fire(labelled('Edit profile'), 'press');
      yield* TestHost.settle;
      expect(lineHeight(play.root.get(titled('Edit profile')))).toBe(18);
      yield* play.fire(labelled('Close'), 'press');
      yield* TestHost.settle;
      yield* play.fire(labelled('Open bottom'), 'press');
      yield* TestHost.settle;
      expect(play.root.get(titled('Edit profile')).props).toMatchObject({
        lineHeight: 28,
        textAlign: 'left',
      });
      yield* play.fire(labelled('Save changes'), 'press');
      yield* TestHost.settle;
      yield* play.fire(labelled('Discard draft'), 'press');
      yield* TestHost.settle;
      expect(lineHeight(play.root.get(titled('Are you absolutely sure?')))).toBe(28);
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
