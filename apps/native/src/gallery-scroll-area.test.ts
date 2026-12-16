import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryScrollArea } from '@/src/gallery-scroll-area';

const Inner = Native.component({
  name: 'ScrollAreaGalleryInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({ init: () => null, update: {}, view: (h) => galleryScrollArea(h)['scroll-area']() });
const Root = Native.component({
  name: 'ScrollAreaGalleryTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => Inner(h, {}) }),
});

type Session = { readonly root: { readonly container: Locator.Node } };
const run = (body: (play: Session) => void) =>
  Effect.runPromise(
    Effect.gen(function* () {
      body(yield* Play.make(Root, {}));
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ) as Effect.Effect<void, unknown, never>,
  );
const scrolls = (play: Session) =>
  Locator.elements(play.root.container).filter((node) => node.tag === 'scroll');

test('native scroll area scrolls the list, the strip and the grid under the finger', async () => {
  await run((play) => {
    const views = scrolls(play);
    // A vertical list, a horizontal strip, and a grid that scrolls down with a sideways scroll inside it.
    expect(views).toHaveLength(4);
    expect(views.filter((node) => node.props?.['horizontal'] === true)).toHaveLength(2);
    expect(views.filter((node) => node.props?.['horizontal'] !== true)).toHaveLength(2);
  });
});

test('native scroll area draws every item of the source demo', async () => {
  await run((play) => {
    const text = Locator.textOf(play.root.container);
    for (const item of ['Tags', 'v1.2.0-beta.50', 'v1.2.0-beta.1', 'Cell 1', 'Cell 40']) {
      expect(text).toContain(item);
    }
    expect(text).toContain('Photo by ');
    expect(text).toContain('Sebastian Pichler');
  });
});
